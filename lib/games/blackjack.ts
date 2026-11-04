import "server-only";
import type { Card } from "../card";
import { draw, shuffleCards } from "../deck";

export type BJState = { deck: Card[]; p: Card[]; d: Card[]; nonce?: number; seedHash?: string };
export type BJResult = "blackjack" | "win" | "push" | "lose" | "bust";

export function handValue(h: Card[]) {
  let t = 0, aces = 0;
  for (const c of h) {
    if (c.r === 1) { aces++; t += 11; } else t += Math.min(c.r, 10);
  }
  while (t > 21 && aces) { t -= 10; aces--; }
  return t;
}

export function newRound(floats: number[]): BJState {
  const deck = shuffleCards(floats, 6);
  return { deck, p: [draw(deck), draw(deck)], d: [draw(deck), draw(deck)] };
}

export function naturalResult(s: BJState): BJResult | null {
  const pb = handValue(s.p) === 21, db = handValue(s.d) === 21;
  if (pb && db) return "push";
  if (pb) return "blackjack";
  if (db) return "lose";
  return null;
}

export function dealerPlay(s: BJState): BJResult {
  while (handValue(s.d) < 17) s.d.push(draw(s.deck)); // ソフト17でも止まる
  const p = handValue(s.p), d = handValue(s.d);
  return d > 21 || p > d ? "win" : p === d ? "push" : "lose";
}

export function bjPayout(stake: bigint, r: BJResult) {
  return { blackjack: (stake * 5n) / 2n, win: stake * 2n, push: stake, lose: 0n, bust: 0n }[r];
}

export const BJ_LABEL: Record<BJResult, string> = {
  blackjack: "ブラックジャック", win: "勝ち", push: "引き分け", lose: "負け", bust: "バースト",
};
