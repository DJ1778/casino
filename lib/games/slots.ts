import "server-only";
import { randomInt } from "node:crypto";

// [記号, 出現の重み, 3つ揃いの倍率]
export const SLOT_SYMBOLS: [string, number, number][] = [
  ["₿", 2, 50], ["7", 3, 25], ["💎", 4, 15], ["Ξ", 6, 10], ["🔔", 8, 6], ["🍒", 10, 4],
];
const POOL = SLOT_SYMBOLS.flatMap(([s, w]) => Array<string>(w).fill(s));

export function spin(stake: bigint) {
  const reels = [0, 1, 2].map(() => POOL[randomInt(POOL.length)]);
  const [a, b, c] = reels;
  let payout = 0n;
  let label = "ハズレ";
  if (a === b && b === c) {
    const m = SLOT_SYMBOLS.find((s) => s[0] === a)![2];
    payout = stake * BigInt(m);
    label = `${a}が3つ揃い ×${m}`;
  } else if (a === b || b === c || a === c) {
    payout = (stake * 3n) / 2n;
    label = "ペア ×1.5";
  }
  return { reels, payout, label };
}
