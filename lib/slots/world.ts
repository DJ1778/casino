
/*
 * 6×5のスキャッター配当スロット（連鎖あり）。
 * - 同じ絵柄が盤面のどこにでも8個以上あれば配当。当たった絵柄は消え、上から新しい絵柄が落ちて連鎖する
 * - スキャッター4個以上でフリースピン10回（フリースピン中は3個以上で+5回）
 * - 倍率ボム（最高10000倍）はフリースピン中だけ出現し、当たりがあったスピンで合計倍率に加算される
 * - 1回のベットでの勝ちは賭け金の100000倍で打ち止め（カンスト）
 */
import { MAX_WIN_CHANCE, type SlotMeta } from "./common";

export const META: SlotMeta = {
  id: "world-bonanza", name: "World Bonanza", maxWin: 100000,
  buys: [
    { id: "fs", label: "フリースピン", cost: 100, desc: "地球儀4個を確定で配置" },
    { id: "super", label: "スーパーフリースピン", cost: 500, desc: "倍率ボムが出やすく最低×5" },
  ],
  ante: { label: "アンテベット", factor: 1.25, desc: "フリースピン当選率が約2倍" },
};
export const COLS = 6, ROWS = 5, CELLS = COLS * ROWS;
export const MAX_WIN = 100_000;

export type Sym = "B" | "K" | "E" | "T" | "H" | "Q" | "R" | "C" | "D" | "S" | "X";
export type Cell = { s: Sym; m?: number };
// 絵柄：[記号, 出現の重み, 8〜9個, 10〜11個, 12個以上 の配当倍率]
export const PAYS: [Sym, number, number, number, number][] = [
  ["B", 3, 12, 30, 60],   // ビットコイン
  ["K", 5, 3, 8, 20],     // 王冠
  ["E", 7, 2, 6, 14],     // イーサ
  ["T", 9, 1.5, 3, 10],   // 星
  ["H", 12, 1, 2, 8],     // ハート
  ["Q", 14, 0.8, 1.5, 6], // 四角い宝石
  ["R", 16, 0.6, 1.2, 4], // 三角の宝石
  ["C", 17, 0.4, 1, 3],   // 丸い宝石
  ["D", 18, 0.3, 0.8, 2], // ひし形の宝石
];
META.pays = { heads: ["8〜9個", "10〜11個", "12個〜"], rows: PAYS.map(([s, , ...v]) => ({ s, v })) };
export const SCATTER_PAY: Record<number, number> = { 4: 2, 5: 5, 6: 50 };
const SCATTER_W = 2;
const BOMBS: [number, number][] = [[2, 30], [3, 20], [4, 15], [5, 12], [6, 8], [8, 6], [10, 5], [12, 4], [15, 3], [20, 3], [25, 2], [50, 1.5], [100, 1], [250, 0.5], [500, 0.3], [1000, 0.15], [10000, 0.02]];
const BOMB_CHANCE = 0.012;

function pickWeighted<T>(r: number, items: [T, number][]): T {
  const total = items.reduce((a, [, w]) => a + w, 0);
  let x = r * total;
  for (const [v, w] of items) { if ((x -= w) < 0) return v; }
  return items[items.length - 1][0];
}
const SYM_W: [Sym, number][] = [...PAYS.map(([s, w]) => [s, w] as [Sym, number]), ["S", SCATTER_W]];

export type Mode = { ante: boolean; superFs: boolean };
const SYM_W_ANTE: [Sym, number][] = [...PAYS.map(([s, w]) => [s, w] as [Sym, number]), ["S", SCATTER_W * 1.22]];

function newCell(next: () => number, free: boolean, mode: Mode = { ante: false, superFs: false }): Cell {
  if (free) {
    const chance = mode.superFs ? BOMB_CHANCE * 3.4 : BOMB_CHANCE;
    if (next() < chance) {
      const pool = mode.superFs ? BOMBS.filter(([v]) => v >= 5) : BOMBS;
      return { s: "X", m: pickWeighted(next(), pool) };
    }
  }
  return { s: pickWeighted(next(), !free && mode.ante ? SYM_W_ANTE : SYM_W) };
}

export type Win = { s: Sym; cells: number[]; pay: number };
export type Step = { grid: Cell[]; wins: Win[] };
export type Spin = { steps: Step[]; base: number; bombs: number; mult: number; win: number; scatters: number; scatterPay: number };

function tumbleSpin(next: () => number, free: boolean, grid: Cell[], mode: Mode): Spin {
  const steps: Step[] = [];
  let base = 0;
  for (;;) {
    const counts = new Map<Sym, number[]>();
    grid.forEach((c, i) => { if (c.s !== "S" && c.s !== "X") counts.set(c.s, [...(counts.get(c.s) ?? []), i]); });
    const wins: Win[] = [];
    for (const [s, cells] of counts) {
      if (cells.length < 8) continue;
      const row = PAYS.find((p) => p[0] === s)!;
      const pay = cells.length >= 12 ? row[4] : cells.length >= 10 ? row[3] : row[2];
      wins.push({ s, cells, pay });
    }
    steps.push({ grid: grid.map((c) => ({ ...c })), wins });
    if (!wins.length) break;
    base += wins.reduce((a, w) => a + w.pay, 0);
    const removed = new Set(wins.flatMap((w) => w.cells));
    const ng: Cell[] = new Array(CELLS);
    for (let c = 0; c < COLS; c++) {
      const keep: Cell[] = [];
      for (let r = ROWS - 1; r >= 0; r--) { const i = r * COLS + c; if (!removed.has(i)) keep.push(grid[i]); }
      for (let r = ROWS - 1, k = 0; r >= 0; r--, k++) ng[r * COLS + c] = k < keep.length ? keep[k] : newCell(next, free, mode);
    }
    grid = ng;
  }
  const last = steps[steps.length - 1].grid;
  const bombs = base > 0 ? last.filter((c) => c.s === "X").reduce((a, c) => a + (c.m ?? 0), 0) : 0;
  const scatters = last.filter((c) => c.s === "S").length;
  const scatterPay = SCATTER_PAY[Math.min(6, scatters)] ?? 0;
  return { steps, base, bombs, mult: 1, win: 0, scatters, scatterPay };
}

const round2 = (x: number) => Math.round(x * 100) / 100;

/** 購入できる機能：ベットに対する価格の倍率 */
export const BUY_COST = { fs: 100, super: 500 } as const;
export type Buy = keyof typeof BUY_COST;

function shuffledIdx(next: () => number) {
  const idx = Array.from({ length: CELLS }, (_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  return idx;
}
/** カンスト演出用の盤面：日本の国旗12個と10000倍ボム */
function maxWinGrid(next: () => number, grid: Cell[]): Cell[] {
  const idx = shuffledIdx(next);
  const g = grid.map((c) => (c.s === "S" ? { s: "D" as Sym } : c));
  idx.slice(0, 12).forEach((i) => (g[i] = { s: "B" }));
  g[idx[12]] = { s: "X", m: 10000 };
  return g;
}

export function play(next: () => number, opts: { ante?: boolean; buy?: string | null } = {}) {
  const buy = (opts.buy ?? null) as Buy | null;
  const mode: Mode = { ante: !!opts.ante && !buy, superFs: buy === "super" };
  const forced = next() < MAX_WIN_CHANCE;
  let grid: Cell[] = Array.from({ length: CELLS }, () => newCell(next, false, mode));
  if (buy) {
    // 購入時はスキャッター4個を確定で配置
    grid = grid.map((c) => (c.s === "S" ? { s: "D" as Sym } : c));
    shuffledIdx(next).slice(0, 4).forEach((i) => (grid[i] = { s: "S" }));
  } else if (forced) grid = maxWinGrid(next, grid);
  let total = 0;
  const spins: (Spin & { free: boolean; fsMult: number })[] = [];
  const base = tumbleSpin(next, false, grid, mode);
  base.mult = base.bombs > 0 ? base.bombs : 1;
  base.win = round2(base.base * base.mult + base.scatterPay);
  total += base.win;
  spins.push({ ...base, free: false, fsMult: base.mult });
  let freeLeft = base.scatters >= 4 ? 10 : 0;
  const freeAwarded = freeLeft;
  // 購入したフリースピンでのカンスト演出は、フリースピンのどこか1回で起きる
  const forcedFsAt = forced && buy ? Math.floor(next() * 10) : -1;
  let fsMult = 0, n = 0;
  while (freeLeft > 0 && total < MAX_WIN) {
    freeLeft--;
    let g = Array.from({ length: CELLS }, () => newCell(next, true, mode));
    if (n === forcedFsAt) g = maxWinGrid(next, g);
    n++;
    const s = tumbleSpin(next, true, g, mode);
    if (s.base > 0 && s.bombs > 0) fsMult += s.bombs;
    s.mult = s.base > 0 && fsMult > 0 ? fsMult : 1;
    s.win = round2(s.base * s.mult + s.scatterPay);
    if (s.scatters >= 3) freeLeft += 5;
    total += s.win;
    spins.push({ ...s, free: true, fsMult });
  }
  const capped = total >= MAX_WIN;
  return { spins, total: round2(Math.min(total, MAX_WIN)), capped, freeAwarded, forced, buy, ante: mode.ante };
}
