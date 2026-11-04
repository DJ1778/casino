import { type Card, SUIT_GLYPH, isRed, rankLabel } from "@/lib/card";

/**
 * anim: "deal" = ディーラーの手元から飛んできて表に返る / "flip" = その場で表に返る / "none"
 */
export default function PlayingCard({ card, anim = "deal", small, delay = 0, hl }: { card: Card | null; anim?: "deal" | "flip" | "none"; small?: boolean; delay?: number; hl?: boolean }) {
  return (
    <div className={`card3d ${anim} ${small ? "small" : ""} ${card ? "" : "down"} ${hl ? "hl" : ""}`} style={delay ? { animationDelay: `${delay}ms` } : undefined}>
      <div className="inner">
        <div className="face back" aria-hidden />
        {card ? (
          <div className={`face front ${isRed(card) ? "red" : ""}`} aria-label={`${SUIT_GLYPH[card.s]}${rankLabel(card.r)}`}>
            <span className="rk">{rankLabel(card.r)}<i>{SUIT_GLYPH[card.s]}</i></span>
            <span className="s">{SUIT_GLYPH[card.s]}</span>
          </div>
        ) : <div className="face front" aria-label="伏せられたカード" />}
      </div>
    </div>
  );
}
