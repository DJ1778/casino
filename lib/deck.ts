import "server-only";
import { randomInt } from "node:crypto";
import type { Card, Suit } from "./card";

export function shuffled(decks: number): Card[] {
  const out: Card[] = [];
  for (let k = 0; k < decks; k++)
    for (const s of ["S", "H", "D", "C"] as Suit[]) for (let r = 1; r <= 13; r++) out.push({ r, s });
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function draw(deck: Card[]): Card {
  const c = deck.pop();
  if (!c) throw new Error("deck empty");
  return c;
}
