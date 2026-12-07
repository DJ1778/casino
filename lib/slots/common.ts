// スロット共通の道具
/** 練習用の特別設定：この確率でカンスト（そのゲームの最大勝利）する。0 にすると通常の抽選だけになる */
export const MAX_WIN_CHANCE = 0.5;

export const round2 = (x: number) => Math.round(x * 100) / 100;

export function pickWeighted<T>(r: number, items: readonly (readonly [T, number])[]): T {
  const total = items.reduce((a, [, w]) => a + w, 0);
  let x = r * total;
  for (const [v, w] of items) { if ((x -= w) < 0) return v; }
  return items[items.length - 1][0];
}

export function shuffledIdx(next: () => number, n: number) {
  const idx = Array.from({ length: n }, (_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  return idx;
}

/** 盤面の上から下へ落とす（消えたマスの分だけ詰めて、上を新しい絵柄で埋める） */
export function gravity<T>(grid: T[], cols: number, rows: number, removed: Set<number>, make: () => T): T[] {
  const ng: T[] = new Array(cols * rows);
  for (let c = 0; c < cols; c++) {
    const keep: T[] = [];
    for (let r = rows - 1; r >= 0; r--) { const i = r * cols + c; if (!removed.has(i)) keep.push(grid[i]); }
    for (let r = rows - 1, k = 0; r >= 0; r--, k++) ng[r * cols + c] = k < keep.length ? keep[k] : make();
  }
  return ng;
}

export type BuyOption = { id: string; label: string; cost: number; desc: string };
export type SlotMeta = {
  id: string; name: string; maxWin: number;
  buys: BuyOption[];
  /** ベットに上乗せして当選率を上げるオプション（倍率） */
  ante?: { label: string; factor: number; desc: string };
  /** 遊び方の画面に出す配当表（見出しと、絵柄ごとの倍率） */
  pays?: { heads: string[]; rows: { s: string; v: number[] }[] };
};
export type SlotResult = { total: number; capped: boolean; forced: boolean; freeAwarded: number; [k: string]: unknown };
