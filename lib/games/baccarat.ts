import "server-only";
import type { Card } from "../card";
import { draw, shuffleCards } from "../deck";

export type BacBets = { player: bigint; banker: bigint; tie: bigint };
const pt = (c: Card) => (c.r >= 10 ? 0 : c.r);
const total = (h: Card[]) => h.reduce((a, c) => a + pt(c), 0) % 10;

export function playBaccarat(bets: BacBets, floats: number[]) {
  const shoe = shuffleCards(floats, 8);
  const p = [draw(shoe), draw(shoe)];
  const b = [draw(shoe), draw(shoe)];
  const natural = total(p) >= 8 || total(b) >= 8;
  if (!natural) {
    let third: number | null = null;
    if (total(p) <= 5) {
      const c = draw(shoe);
      p.push(c);
      third = pt(c);
    }
    const bt = total(b);
    const bankerDraws =
      third === null
        ? bt <= 5
        : bt <= 2 ||
          (bt === 3 && third !== 8) ||
          (bt === 4 && third >= 2 && third <= 7) ||
          (bt === 5 && third >= 4 && third <= 7) ||
          (bt === 6 && third >= 6 && third <= 7);
    if (bankerDraws) b.push(draw(shoe));
  }
  const pv = total(p), bv = total(b);
  const winner = pv > bv ? "player" : bv > pv ? "banker" : "tie";
  let payout = 0n;
  if (winner === "player") payout += bets.player * 2n;
  if (winner === "banker") payout += (bets.banker * 195n) / 100n; // コミッション5%
  if (winner === "tie") payout += bets.tie * 9n + bets.player + bets.banker; // タイは8:1、P/Bは返却
  return { player: p, banker: b, playerTotal: pv, bankerTotal: bv, winner, payout } as const;
}
