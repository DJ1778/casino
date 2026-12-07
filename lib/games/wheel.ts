// Lucky Wheel Show：54マスのホイール。数字に賭けると「その数字×賭け金」の配当（賭け金も戻る）。
// 毎回、トップスロットで1つの賭け先にボーナス倍率が付く。ボーナスゲームはコインフリップとキャッシュハント。
import { pickWeighted, shuffledIdx } from "../slots/common";

export const SEGMENTS = ["1", "2", "5", "10", "20", "COIN", "HUNT"] as const;
export type Seg = (typeof SEGMENTS)[number];
export const COUNTS: Record<Seg, number> = { "1": 22, "2": 14, "5": 7, "10": 4, "20": 2, COIN: 3, HUNT: 2 };
export const SEG_LABEL: Record<Seg, string> = { "1": "1", "2": "2", "5": "5", "10": "10", "20": "20", COIN: "コインフリップ", HUNT: "キャッシュハント" };
/** ホイールの並び（同じ数字が固まらないように決まった順番で配置） */
export const WHEEL: Seg[] = (() => {
  const pool: Seg[] = [];
  const left = { ...COUNTS };
  const order: Seg[] = ["1", "2", "1", "5", "1", "2", "1", "10", "1", "2", "1", "COIN", "1", "2", "1", "5", "1", "20", "1", "2", "1", "HUNT"];
  while (pool.length < 54) for (const s of order) if (left[s] > 0 && pool.length < 54) { pool.push(s); left[s]--; }
  return pool;
})();
const BOOST: [number, number][] = [[2, 40], [3, 25], [5, 15], [10, 10], [25, 4], [50, 1.5]];
const COIN_M: [number, number][] = [[5, 30], [7, 25], [10, 20], [15, 12], [20, 6], [25, 4], [50, 2], [100, 1], [200, 0.3]];
const HUNT_M: [number, number][] = [[10, 30], [15, 22], [20, 18], [25, 12], [30, 8], [50, 5], [75, 3], [100, 1], [200, 0.8], [500, 0.3]];
/** トップスロットで倍率が付く賭け先の確率（どの賭け先も還元率が約95%になるよう調整。残りは「なし」） */
const TOP_W: [Seg | null, number][] = [["1", 0.077], ["2", 0.077], ["5", 0.062], ["10", 0.042], ["20", 0.054], ["COIN", 0.08], ["HUNT", 0.01], [null, 0.598]];

export function spinWheel(next: () => number, bets: Partial<Record<Seg, bigint>>) {
  const top = { seg: pickWeighted(next(), TOP_W), mult: pickWeighted(next(), BOOST) };
  const index = Math.floor(next() * WHEEL.length);
  const seg = WHEEL[index];
  let mult = 0; // 当たった賭け先の倍率（配当 = 賭け金 × (mult + 1)）
  let bonus: null | { kind: "COIN"; red: number; blue: number; side: "red" | "blue" } | { kind: "HUNT"; grid: number[]; pick: number } = null;
  if (seg === "COIN") {
    const red = pickWeighted(next(), COIN_M), blue = pickWeighted(next(), COIN_M), side = next() < 0.5 ? "red" : "blue";
    bonus = { kind: "COIN", red, blue, side };
    mult = side === "red" ? red : blue;
  } else if (seg === "HUNT") {
    const grid = Array.from({ length: 12 }, () => pickWeighted(next(), HUNT_M));
    const pick = shuffledIdx(next, 12)[0];
    bonus = { kind: "HUNT", grid, pick };
    mult = grid[pick];
  } else mult = Number(seg);
  if (top.seg === seg) mult *= top.mult;
  const stake = Object.values(bets).reduce((a, b) => a + (b ?? 0n), 0n);
  const won = bets[seg] ?? 0n;
  const payout = won * BigInt(mult) + won;
  return { index, seg, top, bonus, mult, stake, payout };
}
