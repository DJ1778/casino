// サーバーとブラウザ（検証ツール）の両方で使う、乱数→結果の変換。ここを変えると過去の結果が検証できなくなる。
import type { Card, Suit } from "./card";

export const RTP = 0.99;

export const hmacMessage = (clientSeed: string, nonce: number, round: number) => `${clientSeed}:${nonce}:${round}`;

/** 32バイトのHMACから 0以上1未満の数を8個作る */
export function floatsFromBytes(b: Uint8Array): number[] {
  const out: number[] = [];
  for (let i = 0; i + 4 <= b.length; i += 4) out.push(b[i] / 256 + b[i + 1] / 256 ** 2 + b[i + 2] / 256 ** 3 + b[i + 3] / 256 ** 4);
  return out;
}

export const floatsNeeded = { dice: 1, limbo: 1, slots: 3, mines: 24, plinko: 16, cards: (decks: number) => decks * 52 - 1 };

/* ダイス：0.00〜100.00 */
export const diceRoll = (f: number) => Math.floor(f * 10001) / 100;
export const diceChance = (target: number, over: boolean) => (over ? 100 - target : target);
export const diceMultiplier = (target: number, over: boolean) => Math.floor(((RTP * 100) / diceChance(target, over)) * 10000) / 10000;
export const diceWins = (roll: number, target: number, over: boolean) => (over ? roll > target : roll < target);

/* リンボ：1.00倍〜 */
export const limboResult = (f: number) => Math.min(1_000_000, Math.max(1, Math.floor((RTP / (1 - f)) * 100) / 100));

/* マインズ：5×5 */
export function minePositions(floats: number[], mines: number): number[] {
  const tiles = Array.from({ length: 25 }, (_, i) => i);
  for (let i = 0; i < mines; i++) {
    const j = i + Math.floor(floats[i] * (25 - i));
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  return tiles.slice(0, mines).sort((a, b) => a - b);
}
export function minesMultiplier(mines: number, safePicks: number) {
  if (safePicks === 0) return 1;
  let x = RTP;
  for (let i = 0; i < safePicks; i++) x *= (25 - i) / (25 - mines - i);
  return Math.floor(x * 100) / 100;
}

/* プリンコ */
export const PLINKO_ROWS = [8, 12, 16] as const;
export const PLINKO_RISK = ["low", "medium", "high"] as const;
export type PlinkoRows = (typeof PLINKO_ROWS)[number];
export type PlinkoRisk = (typeof PLINKO_RISK)[number];
const BASE: Record<PlinkoRisk, number> = { low: 1.32, medium: 1.75, high: 2.45 };
function choose(n: number, k: number) { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; }
function round(x: number) { return x >= 100 ? Math.round(x) : x >= 10 ? Math.round(x * 10) / 10 : Math.max(0.1, Math.round(x * 10) / 10); }
export const PLINKO_TABLE: Record<PlinkoRows, Record<PlinkoRisk, number[]>> = Object.fromEntries(
  PLINKO_ROWS.map((n) => [n, Object.fromEntries(PLINKO_RISK.map((risk) => {
    const base = BASE[risk] ** (8 / n);
    const raw = Array.from({ length: n + 1 }, (_, k) => base ** (Math.abs(k - n / 2) ** 1.6));
    const evOf = (t: number[]) => t.reduce((a, m, k) => a + (m * choose(n, k)) / 2 ** n, 0);
    // 丸めた後の還元率が99%以下になるまで全体の倍率を調整
    let scale = RTP / evOf(raw), table = raw.map((m) => round(m * scale));
    for (let i = 0; i < 40 && evOf(table) > RTP; i++) { scale *= 0.995; table = raw.map((m) => round(m * scale)); }
    return [risk, table];
  }))]),
) as any;
export const plinkoPath = (floats: number[], rows: number) => floats.slice(0, rows).map((f) => (f < 0.5 ? 0 : 1));

/* スロット */
export const SLOT_SYMBOLS: [string, number, number][] = [["₿", 2, 50], ["7", 3, 25], ["💎", 4, 15], ["Ξ", 6, 10], ["🔔", 8, 6], ["🍒", 10, 4]];
const POOL = SLOT_SYMBOLS.flatMap(([s, w]) => Array<string>(w).fill(s));
export const slotReels = (floats: number[]) => floats.slice(0, 3).map((f) => POOL[Math.floor(f * POOL.length)]);

/* トランプ：決まった順に並べてから乱数で並べ替える */
export function shuffleCards(floats: number[], decks: number): Card[] {
  const d: Card[] = [];
  for (let k = 0; k < decks; k++) for (const s of ["S", "H", "D", "C"] as Suit[]) for (let r = 1; r <= 13; r++) d.push({ r, s });
  let x = 0;
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(floats[x++] * (i + 1));
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}

/** 倍率（小数）×賭け金を、整数の最小単位で切り捨て計算 */
export const applyMultiplier = (stake: bigint, mult: number) => (stake * BigInt(Math.round(mult * 10000))) / 10000n;

/* クラッシュ：倍率 = e^(0.00006 × 経過ミリ秒)。クラッシュ地点は HMAC(サーバーシード, "crash:ラウンドID:0") から */
export const CRASH_RATE = 0.00006;
export const CRASH_MAX = 1000;
export const crashMultiplierAt = (ms: number) => (ms <= 0 ? 1 : Math.floor(100 * Math.exp(CRASH_RATE * ms)) / 100);
export const crashTimeFor = (m: number) => Math.ceil(Math.log(m) / CRASH_RATE);
export const crashPointFrom = (f: number) => Math.min(CRASH_MAX, limboResult(f));
