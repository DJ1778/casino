export type Suit = "S" | "H" | "D" | "C";
export type Card = { r: number; s: Suit }; // r: 1(A)〜13(K)

export const SUIT_GLYPH: Record<Suit, string> = { S: "♠", H: "♥", D: "♦", C: "♣" };
export const rankLabel = (r: number) => ({ 1: "A", 11: "J", 12: "Q", 13: "K" } as Record<number, string>)[r] ?? String(r);
export const isRed = (c: Card) => c.s === "H" || c.s === "D";
