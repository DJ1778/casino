import { type SlotMeta, MAX_WIN_CHANCE, pickWeighted, round2, shuffledIdx } from "./common";

/*
 * Deep Sea Haul：5×3・10ライン。魚には賞金（ベットの倍率）が付いている。
 * 宝箱（スキャッター）3/4/5個でフリースピン10/15/20回。フリースピン中だけダイバー（ワイルド）が出て、
 * 画面の魚の賞金をすべて回収する（ダイバーの数 × レベル倍率）。ダイバーを4人集めるごとに+10回、倍率 ×2→×3→×10。
 */
export const META: SlotMeta = {
  id: "deep-sea-haul", name: "Deep Sea Haul", maxWin: 20000,
  buys: [{ id: "fs", label: "フリースピン", cost: 160, desc: "宝箱3個を確定で配置" }],
  ante: { label: "アンテベット", factor: 1.5, desc: "宝箱が出やすくなる" },
};
export const COLS = 5, ROWS = 3;
export const LINES: number[][] = [
  [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2],
  [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 2, 1, 0, 1],
];
type Sym = "O" | "B" | "R" | "F" | "A" | "K" | "Q" | "J" | "T" | "X" | "D";
// [絵柄, 重み, 3個, 4個, 5個]（ベットに対する倍率）
export const PAYS: [Sym, number, number, number, number][] = [
  ["O", 4, 6, 24, 240], ["B", 5, 3.6, 18, 120], ["R", 6, 3.6, 12, 90], ["F", 9, 2.4, 12, 60],
  ["A", 10, 2.4, 9.6, 48], ["K", 10, 2.4, 9.6, 48], ["Q", 12, 1.2, 6, 30], ["J", 12, 1.2, 6, 30], ["T", 12, 1.2, 6, 30],
];
META.pays = { heads: ["3個", "4個", "5個"], rows: PAYS.map(([s, , ...v]) => ({ s, v })) };
const X_W = 1.6, D_W = 1.5;
const FISH: [number, number][] = [[2, 40], [5, 25], [10, 14], [15, 8], [20, 6], [25, 4], [50, 2], [250, 0.4], [2000, 0.05], [5000, 0.02]];
const LEVEL_MULT = [1, 2, 3, 10];
export type Cell = { s: Sym; v?: number };

function newCell(next: () => number, free: boolean, ante: boolean): Cell {
  const w: [Sym, number][] = [...PAYS.map((p) => [p[0], p[1]] as [Sym, number]), ["X", ante ? X_W * 1.5 : X_W], ...(free ? [["D", D_W] as [Sym, number]] : [])];
  const s = pickWeighted(next(), w);
  return s === "F" ? { s, v: pickWeighted(next(), FISH) } : { s };
}

function lineWins(grid: Cell[]) {
  const wins: { line: number; s: Sym; len: number; pay: number }[] = [];
  LINES.forEach((ln, li) => {
    const cells = ln.map((r, c) => grid[r * COLS + c]);
    const first = cells.find((c) => c.s !== "D");
    if (!first || first.s === "X") return;
    let len = 0;
    for (const c of cells) { if (c.s === first.s || c.s === "D") len++; else break; }
    if (len >= 3) { const row = PAYS.find((p) => p[0] === first.s)!; wins.push({ line: li, s: first.s, len, pay: row[len - 1] as number }); }
  });
  return wins;
}

type Spin = { grid: Cell[]; wins: ReturnType<typeof lineWins>; lineWin: number; collect: number; divers: number; level: number; mult: number; retrigger: boolean; win: number; scatters: number; free: boolean };

export function play(next: () => number, opts: { ante?: boolean; buy?: string | null }) {
  const buy = opts.buy ?? null, ante = !!opts.ante && !buy;
  const forced = next() < MAX_WIN_CHANCE;
  let grid = Array.from({ length: 15 }, () => newCell(next, false, ante));
  if (buy || forced) {
    grid = grid.map((c) => (c.s === "X" ? { s: "Q" as Sym } : c));
    // 宝箱は別々のリールに3個
    shuffledIdx(next, 5).slice(0, 3).forEach((c) => (grid[Math.floor(next() * 3) * COLS + c] = { s: "X" }));
  }
  const spins: Spin[] = [];
  const bw = lineWins(grid);
  const scat = grid.filter((c) => c.s === "X").length;
  const baseLine = bw.reduce((a, w) => a + w.pay, 0);
  const scatPay = scat >= 5 ? 20 : scat >= 4 ? 5 : scat >= 3 ? 2 : 0;
  spins.push({ grid, wins: bw, lineWin: baseLine, collect: 0, divers: 0, level: 0, mult: 1, retrigger: false, win: round2(baseLine + scatPay), scatters: scat, free: false });
  let total = baseLine + scatPay;
  let left = scat >= 5 ? 20 : scat >= 4 ? 15 : scat >= 3 ? 10 : 0;
  const freeAwarded = left;
  let collected = 0, level = 0, n = 0;
  const forcedAt = forced && left ? Math.floor(next() * 6) : -1;
  while (left > 0 && total < META.maxWin) {
    left--;
    let g = Array.from({ length: 15 }, () => newCell(next, true, false));
    if (n === forcedAt) {
      // カンスト演出：レベル最大（×10）、ダイバー3人と大物の魚
      level = 3; collected = Math.max(collected, 12);
      g = g.map((c) => (c.s === "D" || c.s === "X" ? { s: "J" as Sym } : c));
      const idx = shuffledIdx(next, 15);
      idx.slice(0, 3).forEach((i) => (g[i] = { s: "D" }));
      idx.slice(3, 6).forEach((i, k) => (g[i] = { s: "F", v: [5000, 2000, 250][k] }));
    }
    n++;
    const wins = lineWins(g);
    const lineWin = wins.reduce((a, w) => a + w.pay, 0);
    const divers = g.filter((c) => c.s === "D").length;
    const fishSum = g.reduce((a, c) => a + (c.s === "F" ? c.v ?? 0 : 0), 0);
    const mult = LEVEL_MULT[level];
    const collect = divers && fishSum ? fishSum * divers * mult : 0;
    let retrigger = false;
    if (divers) {
      const before = Math.floor(collected / 4);
      collected += divers;
      const after = Math.min(3, Math.floor(collected / 4));
      if (after > before && level < 3) { level = after; left += 10; retrigger = true; }
    }
    const win = round2(lineWin + collect);
    total += win;
    spins.push({ grid: g, wins, lineWin, collect, divers, level, mult, retrigger, win, scatters: g.filter((c) => c.s === "X").length, free: true });
  }
  const capped = total >= META.maxWin;
  return { spins, total: round2(Math.min(total, META.maxWin)), capped, forced, freeAwarded };
}
