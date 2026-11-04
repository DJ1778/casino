import "server-only";

import type { Card } from "../card";

// カジノ・ホールデム（ディーラーと1対1）。役の判定は7枚から最も強い5枚。
export const HAND_JA = ["ハイカード", "ワンペア", "ツーペア", "スリーカード", "ストレート", "フラッシュ", "フルハウス", "フォーカード", "ストレートフラッシュ", "ロイヤルフラッシュ"];
// アンティの配当（プレイヤーの役ごと、賭け金に対する倍率）
export const ANTE_PAY: Record<number, number> = { 9: 100, 8: 20, 7: 10, 6: 3, 5: 2 }; // それ以外は1倍

const rv = (c: Card) => (c.r === 1 ? 14 : c.r);

function eval5(cs: Card[]) {
  const vals = cs.map(rv).sort((a, b) => b - a);
  const counts = new Map<number, number>();
  vals.forEach((v) => counts.set(v, (counts.get(v) ?? 0) + 1));
  const groups = [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const flush = cs.every((c) => c.s === cs[0].s);
  const uniq = [...new Set(vals)];
  let straightHigh = 0;
  if (uniq.length === 5) {
    if (vals[0] - vals[4] === 4) straightHigh = vals[0];
    else if (vals.join() === "14,5,4,3,2") straightHigh = 5;
  }
  let cat: number, tb: number[];
  if (straightHigh && flush) { cat = straightHigh === 14 ? 9 : 8; tb = [straightHigh]; }
  else if (groups[0][1] === 4) { cat = 7; tb = [groups[0][0], groups[1][0]]; }
  else if (groups[0][1] === 3 && groups[1][1] === 2) { cat = 6; tb = [groups[0][0], groups[1][0]]; }
  else if (flush) { cat = 5; tb = vals; }
  else if (straightHigh) { cat = 4; tb = [straightHigh]; }
  else if (groups[0][1] === 3) { cat = 3; tb = groups.map((g) => g[0]); }
  else if (groups[0][1] === 2 && groups[1][1] === 2) { cat = 2; tb = groups.map((g) => g[0]); }
  else if (groups[0][1] === 2) { cat = 1; tb = groups.map((g) => g[0]); }
  else { cat = 0; tb = vals; }
  const score = tb.concat([0, 0, 0, 0, 0]).slice(0, 5).reduce((a, v) => a * 15 + v, cat);
  return { cat, score, pairRank: cat === 1 ? groups[0][0] : 0 };
}

/** 5〜7枚から最も強い5枚の組み合わせ */
export function best7(cards: Card[]) {
  let best = { cat: -1, score: -1, pairRank: 0, five: [] as Card[] };
  const n = cards.length;
  const rec = (start: number, pick: Card[]) => {
    if (pick.length === 5) { const e = eval5(pick); if (e.score > best.score) best = { ...e, five: [...pick] }; return; }
    for (let i = start; i <= n - (5 - pick.length); i++) rec(i + 1, [...pick, cards[i]]);
  };
  rec(0, []);
  return best;
}

/** ディーラーは4のワンペア以上で勝負成立 */
export const qualifies = (h: { cat: number; pairRank: number }) => h.cat >= 2 || (h.cat === 1 && h.pairRank >= 4);
