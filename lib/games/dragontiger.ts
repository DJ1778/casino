import type { Card } from "../card";
import { draw, shuffleCards } from "../deck";

// ドラゴンタイガー：1枚ずつ配って大きいほうが勝ち（A=1が最弱、K=13が最強）。
// ドラゴン／タイガーは1:1（タイのときは半額返却）、タイ11:1、スーテッドタイ（同じマーク）50:1。
export type DTBets = { dragon: bigint; tiger: bigint; tie: bigint; suited: bigint };
export function playDT(floats: number[], b: DTBets) {
  const shoe = shuffleCards(floats, 8);
  const dragon = draw(shoe), tiger = draw(shoe);
  const tie = dragon.r === tiger.r, suited = tie && dragon.s === tiger.s;
  const winner = tie ? "tie" : dragon.r > tiger.r ? "dragon" : "tiger";
  let payout = 0n;
  if (winner === "dragon") payout += b.dragon * 2n;
  if (winner === "tiger") payout += b.tiger * 2n;
  if (tie) payout += (b.dragon + b.tiger) / 2n + b.tie * 12n;
  if (suited) payout += b.suited * 51n;
  return { dragon, tiger, winner, suited, payout } as { dragon: Card; tiger: Card; winner: "dragon" | "tiger" | "tie"; suited: boolean; payout: bigint };
}
