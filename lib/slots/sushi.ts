import { type SlotMeta, MAX_WIN_CHANCE, gravity, pickWeighted, round2, shuffledIdx } from "./common";

/*
 * Sushi Cluster：7×7 のクラスター配当（縦横に5個以上つながると当たり）と連鎖。
 * 当たったマスに印が付き、印の付いたマスで再び当たると倍率スポット（×2→×4…×128）になる。
 * クラスターの配当 × そのクラスター内の倍率スポットの合計。通常時は1スピンで倍率がリセット、フリースピン中は持ち越し。
 */
export const META: SlotMeta = {
  id: "sushi-cluster", name: "Sushi Cluster", maxWin: 25000,
  buys: [
    { id: "fs", label: "フリースピン", cost: 30, desc: "招き猫3個以上を確定で配置" },
    { id: "super", label: "スーパーフリースピン", cost: 240, desc: "全マスが×2の倍率スポットから開始" },
  ],
  ante: { label: "アンテベット", factor: 1.25, desc: "招き猫が出やすくなる" },
};
export const COLS = 7, ROWS = 7, N = 49;
type Sym = "M" | "S" | "E" | "T" | "K" | "I" | "W" | "C";
// [絵柄, 重み, 5-6, 7-8, 9-10, 11-12, 13-14, 15個以上]
export const PAYS: [Sym, number, ...number[]][] = [
  ["M", 6, 3.45, 6.9, 17.2, 34.5, 86.2, 345],
  ["S", 9, 2.76, 5.17, 13.8, 27.6, 69, 207],
  ["E", 11, 2.07, 4.14, 10.35, 20.7, 51.7, 138],
  ["T", 13, 1.72, 3.45, 8.62, 17.2, 41.4, 103.5],
  ["K", 15, 1.38, 2.76, 6.9, 13.8, 34.5, 86.2],
  ["I", 17, 1.03, 2.07, 5.17, 10.35, 27.6, 69],
  ["W", 19, 0.69, 1.72, 3.45, 8.62, 20.7, 51.7],
];
META.pays = { heads: ["5-6", "7-8", "9-10", "11-12", "13-14", "15+"], rows: PAYS.map(([s, , ...v]) => ({ s, v: v as number[] })) };
const FS_BY_SCATTER: Record<number, number> = { 3: 10, 4: 12, 5: 15, 6: 20, 7: 30 };
const CAT_W = 0.55;
const W_BASE: [Sym, number][] = [...PAYS.map((p) => [p[0], p[1]] as [Sym, number]), ["C", CAT_W]];
const W_ANTE: [Sym, number][] = [...PAYS.map((p) => [p[0], p[1]] as [Sym, number]), ["C", CAT_W * 1.25]];

const payFor = (s: Sym, n: number) => { const row = PAYS.find((p) => p[0] === s)!; const tier = n >= 15 ? 5 : n >= 13 ? 4 : n >= 11 ? 3 : n >= 9 ? 2 : n >= 7 ? 1 : 0; return row[2 + tier] as number; };
export const payTable = PAYS;
const spotMult = (lv: number) => (lv >= 2 ? 2 ** (lv - 1) : 0); // 0=なし, 1=印, 2=×2, 3=×4 … 8=×128

function clusters(grid: Sym[]) {
  const seen = new Uint8Array(N), out: { s: Sym; cells: number[] }[] = [];
  for (let i = 0; i < N; i++) {
    if (seen[i] || grid[i] === "C") continue;
    const s = grid[i], stack = [i], cells: number[] = []; seen[i] = 1;
    while (stack.length) {
      const j = stack.pop()!; cells.push(j);
      const r = Math.floor(j / COLS), c = j % COLS;
      for (const k of [r > 0 ? j - COLS : -1, r < ROWS - 1 ? j + COLS : -1, c > 0 ? j - 1 : -1, c < COLS - 1 ? j + 1 : -1])
        if (k >= 0 && !seen[k] && grid[k] === s) { seen[k] = 1; stack.push(k); }
    }
    if (cells.length >= 5) out.push({ s, cells });
  }
  return out;
}

type Step = { grid: Sym[]; spots: number[]; wins: { s: Sym; cells: number[]; pay: number; mult: number }[] };
type Spin = { steps: Step[]; win: number; scatters: number; free: boolean };

function playSpin(next: () => number, grid: Sym[], spots: number[], free: boolean, ante: boolean): Spin {
  const make = () => pickWeighted(next(), ante && !free ? W_ANTE : W_BASE);
  const steps: Step[] = [];
  let win = 0;
  for (;;) {
    const cl = clusters(grid);
    const wins = cl.map(({ s, cells }) => {
      const m = cells.reduce((a, i) => a + spotMult(spots[i]), 0);
      return { s, cells, pay: payFor(s, cells.length), mult: m || 1 };
    });
    steps.push({ grid: [...grid], spots: [...spots], wins });
    if (!wins.length) break;
    win += wins.reduce((a, w) => a + w.pay * w.mult, 0);
    const removed = new Set(wins.flatMap((w) => w.cells));
    removed.forEach((i) => { spots[i] = Math.min(8, spots[i] + 1); });
    grid = gravity(grid, COLS, ROWS, removed, make);
  }
  return { steps, win: round2(win), scatters: grid.filter((s) => s === "C").length, free };
}

export function play(next: () => number, opts: { ante?: boolean; buy?: string | null }) {
  const buy = opts.buy ?? null, ante = !!opts.ante && !buy;
  const forced = next() < MAX_WIN_CHANCE;
  const make = () => pickWeighted(next(), ante ? W_ANTE : W_BASE);
  let grid: Sym[] = Array.from({ length: N }, make);
  if (buy || forced) {
    grid = grid.map((s) => (s === "C" ? "W" : s));
    shuffledIdx(next, N).slice(0, buy ? 3 + Math.floor(next() * 2) : 3).forEach((i) => (grid[i] = "C"));
  }
  const spins: Spin[] = [];
  let total = 0;
  const base = playSpin(next, grid, new Array(N).fill(0), false, ante);
  spins.push(base); total += base.win;
  let left = FS_BY_SCATTER[Math.min(7, base.scatters)] ?? 0;
  const freeAwarded = left;
  const spots = new Array(N).fill(buy === "super" ? 2 : 0);
  const forcedAt = forced && left ? Math.floor(next() * Math.min(left, 5)) : -1;
  let n = 0, golden = -1;
  while (left > 0 && total < META.maxWin) {
    left--;
    let g: Sym[] = Array.from({ length: N }, () => pickWeighted(next(), W_BASE));
    if (n === forcedAt) {
      // カンスト演出：全マスが×128の「ゴールデンボード」に大トロのクラスター
      spots.fill(8);
      for (let i = 2 * COLS; i < 5 * COLS; i++) g[i] = "M"; // 3段ぶんの大トロがつながる
      g = g.map((s) => (s === "C" ? "W" : s));
      golden = spins.length;
    }
    const s = playSpin(next, g, spots, true, false);
    if (s.scatters >= 3) left += FS_BY_SCATTER[Math.min(7, s.scatters)] ?? 0;
    spins.push(s); total += s.win; n++;
  }
  const capped = total >= META.maxWin;
  return { spins, total: round2(Math.min(total, META.maxWin)), capped, forced, freeAwarded, golden };
}
