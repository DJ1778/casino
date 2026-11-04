import "server-only";
import type { Card } from "../card";

// ジャックス・オア・ベター（9/6）。倍率は賭け金に対する払い戻し額。
export const PAYTABLE = [
  ["royal", "ロイヤルフラッシュ", 800],
  ["sflush", "ストレートフラッシュ", 50],
  ["quads", "フォーカード", 25],
  ["full", "フルハウス", 9],
  ["flush", "フラッシュ", 6],
  ["straight", "ストレート", 4],
  ["trips", "スリーカード", 3],
  ["twopair", "ツーペア", 2],
  ["jacks", "ジャック以上のワンペア", 1],
] as const;
export type HandRank = (typeof PAYTABLE)[number][0] | "none";

export function evaluate(hand: Card[]): HandRank {
  const ranks = hand.map((c) => (c.r === 1 ? 14 : c.r)).sort((a, b) => a - b);
  const counts = new Map<number, number>();
  ranks.forEach((r) => counts.set(r, (counts.get(r) ?? 0) + 1));
  const groups = [...counts.values()].sort((a, b) => b - a);
  const flush = hand.every((c) => c.s === hand[0].s);
  const uniq = counts.size === 5;
  const wheel = ranks.join() === "2,3,4,5,14";
  const straight = uniq && (ranks[4] - ranks[0] === 4 || wheel);
  if (straight && flush) return ranks[0] === 10 ? "royal" : "sflush";
  if (groups[0] === 4) return "quads";
  if (groups[0] === 3 && groups[1] === 2) return "full";
  if (flush) return "flush";
  if (straight) return "straight";
  if (groups[0] === 3) return "trips";
  if (groups[0] === 2 && groups[1] === 2) return "twopair";
  if (groups[0] === 2 && [...counts].some(([r, n]) => n === 2 && r >= 11)) return "jacks";
  return "none";
}

export function rankInfo(r: HandRank) {
  const row = PAYTABLE.find((p) => p[0] === r);
  return row ? { label: row[1] as string, mult: row[2] as number } : { label: "役なし", mult: 0 };
}
