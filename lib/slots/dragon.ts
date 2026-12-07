import { type SlotMeta, MAX_WIN_CHANCE, pickWeighted, round2, shuffledIdx } from "./common";

/*
 * Lucky Dragon：5×3・10ライン ＋ Hold & Win。
 * 金貨が6枚以上でホールド＆ウィン突入。金貨はその場に固定され、リスピン3回。新しい金貨が出るたびに3回へ戻る。
 * 金貨には賞金（ベットの倍率）かジャックポット（MINI/MINOR/MAJOR）が付き、15マス全部埋まると GRAND。
 */
export const META: SlotMeta = {
  id: "lucky-dragon", name: "Lucky Dragon", maxWin: 5000,
  buys: [{ id: "hw", label: "ホールド＆ウィン", cost: 85, desc: "金貨6枚で確定スタート" }],
  ante: { label: "アンテベット", factor: 1.5, desc: "金貨が出やすくなる" },
};
export const JACKPOTS = { MINI: 15, MINOR: 40, MAJOR: 300, GRAND: 2500 } as const;
export const COLS = 5, ROWS = 3, N = 15;
export const LINES: number[][] = [
  [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2],
  [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 2, 1, 0, 1],
];
type Sym = "W" | "D" | "I" | "L" | "F" | "A" | "K" | "Q" | "J" | "O";
export const PAYS: [Sym, number, number, number, number][] = [
  ["D", 3, 4.5, 18, 75], ["I", 5, 3, 12, 45], ["L", 6, 2.2, 7.5, 30], ["F", 7, 1.5, 6, 22.5],
  ["A", 10, 0.9, 3, 12], ["K", 10, 0.9, 3, 12], ["Q", 12, 0.6, 2.2, 9], ["J", 12, 0.6, 2.2, 9],
];
META.pays = { heads: ["3個", "4個", "5個"], rows: PAYS.map(([s, , ...v]) => ({ s, v })) };
const W_W = 2.2;
const COIN_W = 9;
const COIN_VALUES: [number | keyof typeof JACKPOTS, number][] = [[1, 30], [2, 25], [3, 18], [5, 12], [8, 8], [10, 6], [15, 4], [25, 2], ["MINI", 1.5], ["MINOR", 0.5], ["MAJOR", 0.08]];
const RESPIN_P = 0.075;
export type Cell = { s: Sym; v?: number; jp?: string };

const coin = (next: () => number): Cell => {
  const v = pickWeighted(next(), COIN_VALUES);
  return typeof v === "number" ? { s: "O", v } : { s: "O", jp: v, v: JACKPOTS[v] };
};
function newCell(next: () => number, ante: boolean): Cell {
  const w: [Sym, number][] = [...PAYS.map((p) => [p[0], p[1]] as [Sym, number]), ["W", W_W], ["O", ante ? COIN_W * 1.2 : COIN_W]];
  const s = pickWeighted(next(), w);
  return s === "O" ? coin(next) : { s };
}

function lineWins(grid: Cell[]) {
  const wins: { line: number; s: Sym; len: number; pay: number }[] = [];
  LINES.forEach((ln, li) => {
    const cells = ln.map((r, c) => grid[r * COLS + c]);
    const first = cells.find((c) => c.s !== "W");
    if (!first || first.s === "O") return;
    let len = 0;
    for (const c of cells) { if (c.s === first.s || c.s === "W") len++; else break; }
    if (len >= 3) { const row = PAYS.find((p) => p[0] === first.s)!; wins.push({ line: li, s: first.s, len, pay: row[len - 1] as number }); }
  });
  return wins;
}

export function play(next: () => number, opts: { ante?: boolean; buy?: string | null }) {
  const buy = opts.buy ?? null, ante = !!opts.ante && !buy;
  const forced = next() < MAX_WIN_CHANCE;
  let grid = Array.from({ length: N }, () => newCell(next, ante));
  if (buy || forced) {
    grid = grid.map((c) => (c.s === "O" ? { s: "J" as Sym } : c));
    shuffledIdx(next, N).slice(0, 6).forEach((i) => (grid[i] = coin(next)));
  }
  const wins = lineWins(grid);
  const lineWin = wins.reduce((a, w) => a + w.pay, 0);
  let total = lineWin;
  const coins0 = grid.filter((c) => c.s === "O").length;
  const rounds: { add: { i: number; c: Cell }[]; left: number }[] = [];
  let board: (Cell | null)[] | null = null;
  let holdWin = 0, grand = false;
  if (coins0 >= 6) {
    board = grid.map((c) => (c.s === "O" ? c : null));
    let left = 3;
    while (left > 0 && board.some((c) => !c)) {
      const add: { i: number; c: Cell }[] = [];
      if (forced && rounds.length === 0) {
        // カンスト演出：最初のリスピンで残りのマスがすべて金貨（MAJOR）で埋まる
        board.forEach((c, i) => { if (!c) add.push({ i, c: { s: "O", jp: "MAJOR", v: JACKPOTS.MAJOR } }); });
      } else board.forEach((c, i) => { if (!c && next() < RESPIN_P) add.push({ i, c: coin(next) }); });
      add.forEach(({ i, c }) => (board![i] = c));
      left = add.length ? 3 : left - 1;
      rounds.push({ add, left });
    }
    grand = board.every((c) => c);
    holdWin = board.reduce((a, c) => a + (c?.v ?? 0), 0) + (grand ? JACKPOTS.GRAND : 0);
    total += holdWin;
  }
  const capped = total >= META.maxWin;
  return { grid, wins, lineWin, rounds, holdWin, grand, total: round2(Math.min(total, META.maxWin)), capped, forced, freeAwarded: board ? 1 : 0 };
}
