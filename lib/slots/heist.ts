import { type SlotMeta, MAX_WIN_CHANCE, pickWeighted, round2, shuffledIdx } from "./common";

/*
 * Cyber Heist：5リール×4段、1024通り（左のリールから隣り合うリールに同じ絵柄が続けば当たり）。
 * ワイルドは2〜4リールにだけ出現し、倍率を持つ（通常時×2〜×5、フリースピン中×2〜×100）。当たりに絡んだワイルドの倍率は足し算。
 * スキャッター3個で「ハイストスピン」（ワイルドがその場に固定）、4個以上で「メガハイスト」（固定ワイルドの倍率がスピンごとに+1）。
 * ボーナスハント：ベット×3でスキャッターが出やすくなる。
 */
export const META: SlotMeta = {
  id: "cyber-heist", name: "Cyber Heist", maxWin: 50000,
  buys: [
    { id: "heist", label: "ハイストスピン", cost: 85, desc: "スキャッター3個・固定ワイルド" },
    { id: "mega", label: "メガハイスト", cost: 120, desc: "スキャッター4個・固定ワイルドの倍率が毎回+1" },
  ],
  ante: { label: "ボーナスハント", factor: 3, desc: "ボーナスが約7倍出やすくなる" },
};
export const COLS = 5, ROWS = 4;
type Sym = "V" | "G" | "C" | "K" | "a" | "b" | "c" | "d" | "W" | "S";
// [絵柄, 重み, 3, 4, 5リール]（1通りあたり、ベットに対する倍率）
export const PAYS: [Sym, number, number, number, number][] = [
  ["V", 3, 0.3, 1, 3.2], ["G", 4, 0.25, 0.65, 2], ["C", 5, 0.2, 0.5, 1.3], ["K", 6, 0.13, 0.4, 1],
  ["a", 9, 0.06, 0.2, 0.5], ["b", 9, 0.06, 0.2, 0.5], ["c", 10, 0.05, 0.13, 0.4], ["d", 10, 0.05, 0.13, 0.4],
];
META.pays = { heads: ["3リール", "4リール", "5リール"], rows: PAYS.map(([s, , ...v]) => ({ s, v })) };
const WILD_MULTS: [number, number][] = [[2, 40], [3, 25], [5, 15], [10, 10], [25, 5], [50, 2], [100, 1]];
const W_W = 0.5, S_W = 0.9;
const BASE_MULTS: [number, number][] = [[2, 60], [3, 30], [5, 10]];
export type Cell = { s: Sym; m?: number; sticky?: boolean };

function newCell(next: () => number, reel: number, hunt: boolean, free = false): Cell {
  const w: [Sym, number][] = [...PAYS.map((p) => [p[0], p[1]] as [Sym, number]), ["S", hunt ? S_W * 2.05 : S_W]];
  if (reel >= 1 && reel <= 3) w.push(["W", W_W]);
  const s = pickWeighted(next(), w);
  return s === "W" ? { s, m: pickWeighted(next(), free ? WILD_MULTS : BASE_MULTS) } : { s };
}

export function evaluate(grid: Cell[]) {
  const wins: { s: Sym; reels: number; ways: number; mult: number; pay: number; cells: number[] }[] = [];
  for (const [s, , ...pays] of PAYS) {
    let ways = 1, len = 0;
    const cells: number[] = [], wildMults = new Set<number>();
    for (let c = 0; c < COLS; c++) {
      let cnt = 0;
      for (let r = 0; r < ROWS; r++) {
        const i = r * COLS + c, cell = grid[i];
        if (cell.s === s || cell.s === "W") { cnt++; cells.push(i); if (cell.s === "W") wildMults.add(i); }
      }
      if (!cnt) break;
      ways *= cnt; len++;
    }
    if (len >= 3) {
      const used = cells.filter((i) => i % COLS < len);
      const mult = [...wildMults].filter((i) => i % COLS < len).reduce((a, i) => a + (grid[i].m ?? 0), 0) || 1;
      wins.push({ s, reels: len, ways, mult, pay: (pays[len - 3] as number) * ways * mult, cells: used });
    }
  }
  return wins;
}

type Spin = { grid: Cell[]; wins: ReturnType<typeof evaluate>; win: number; scatters: number; free: boolean };

export function play(next: () => number, opts: { ante?: boolean; buy?: string | null }) {
  const buy = opts.buy ?? null, hunt = !!opts.ante && !buy;
  const forced = next() < MAX_WIN_CHANCE;
  let grid = Array.from({ length: 20 }, (_, i) => newCell(next, i % COLS, hunt));
  const want = buy === "mega" ? 4 : buy === "heist" || forced ? 3 : 0;
  if (want) {
    grid = grid.map((c) => (c.s === "S" ? { s: "d" as Sym } : c));
    shuffledIdx(next, 5).slice(0, want).forEach((c) => (grid[Math.floor(next() * ROWS) * COLS + c] = { s: "S" }));
  }
  const spins: Spin[] = [];
  const bw = evaluate(grid);
  const sc = grid.filter((c) => c.s === "S").length;
  const baseWin = round2(bw.reduce((a, w) => a + w.pay, 0) + (sc >= 5 ? 20 : sc >= 4 ? 5 : sc >= 3 ? 2 : 0));
  spins.push({ grid, wins: bw, win: baseWin, scatters: sc, free: false });
  let total = baseWin;
  const mode = sc >= 4 ? "mega" : sc >= 3 ? "heist" : null;
  let left = mode ? 10 : 0;
  const freeAwarded = left;
  const sticky = new Map<number, number>(); // マス → 倍率
  const forcedAt = forced && left ? Math.floor(next() * 6) : -1;
  let n = 0;
  while (left > 0 && total < META.maxWin) {
    left--;
    if (mode === "mega") sticky.forEach((m, i) => sticky.set(i, m + 1));
    let g = Array.from({ length: 20 }, (_, i) => (sticky.has(i) ? { s: "W" as Sym, m: sticky.get(i), sticky: true } : newCell(next, i % COLS, false, true)));
    if (n === forcedAt) {
      // カンスト演出：2〜4リールが×100ワイルド、1・5リールに金庫
      g = g.map((c, i) => { const col = i % COLS; return col === 0 || col === 4 ? { s: "V" as Sym } : { s: "W" as Sym, m: 100, sticky: c.sticky }; });
    }
    n++;
    g.forEach((c, i) => { if (c.s === "W" && !sticky.has(i)) sticky.set(i, c.m ?? 2); });
    const wins = evaluate(g);
    const s = g.filter((c) => c.s === "S").length;
    if (s >= 3) left += 5;
    const win = round2(wins.reduce((a, w) => a + w.pay, 0));
    total += win;
    spins.push({ grid: g, wins, win, scatters: s, free: true });
  }
  const capped = total >= META.maxWin;
  return { spins, total: round2(Math.min(total, META.maxWin)), capped, forced, freeAwarded, mode };
}
