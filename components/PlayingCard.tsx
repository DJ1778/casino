import { type Card, SUIT_GLYPH, isRed, rankLabel } from "@/lib/card";

export default function PlayingCard({ card }: { card: Card | null }) {
  if (!card) return <div className="card back" aria-label="伏せられたカード" />;
  return (
    <div className={`card ${isRed(card) ? "red" : ""}`} aria-label={`${SUIT_GLYPH[card.s]}${rankLabel(card.r)}`}>
      <span>{rankLabel(card.r)}</span>
      <span className="s">{SUIT_GLYPH[card.s]}</span>
    </div>
  );
}
