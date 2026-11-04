import type { Card } from "./card";
export { shuffleCards } from "./fair-shared";

export function draw(deck: Card[]): Card {
  const c = deck.pop();
  if (!c) throw new Error("deck empty");
  return c;
}
