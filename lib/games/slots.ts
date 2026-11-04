import "server-only";
import { SLOT_SYMBOLS, slotReels } from "../fair-shared";

export function spin(stake: bigint, floats: number[]) {
  const reels = slotReels(floats);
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
