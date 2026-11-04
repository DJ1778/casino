import { requireUser } from "@/lib/auth";
import type { Coin } from "@/lib/coins";
import { prisma } from "@/lib/db";
import { applyMultiplier, crashMultiplierAt } from "@/lib/fair-shared";
import { ApiError, route } from "@/lib/http";
import { credit, recordPlay, wallets } from "@/lib/wallet";

// 降りる倍率はサーバーの時計で決める（ブラウザの表示が遅れていても有利にはならない）
export const POST = route(async () => {
  const u = await requireUser();
  const now = Date.now();
  const r = await prisma.crashRound.findFirst({ orderBy: { id: "desc" } });
  if (!r || now < r.startAt.getTime()) throw new ApiError(409, "まだラウンドが始まっていません。");
  if (now >= r.endAt.getTime()) throw new ApiError(409, "間に合いませんでした。クラッシュしています。");
  let m = crashMultiplierAt(now - r.startAt.getTime());
  return prisma.$transaction(async (tx) => {
    const bet = await tx.crashBet.findUnique({ where: { roundId_userId: { roundId: r.id, userId: u.id } } });
    if (!bet || bet.cashedAt !== null) throw new ApiError(409, "降りられるベットがありません。");
    if (bet.autoCashout !== null && bet.autoCashout < m) m = bet.autoCashout;
    const payout = applyMultiplier(bet.stake, m);
    const upd = await tx.crashBet.updateMany({ where: { id: bet.id, cashedAt: null }, data: { cashedAt: m, payout } });
    if (!upd.count) throw new ApiError(409, "降りられるベットがありません。");
    await credit(tx, u.id, bet.coin as Coin, payout);
    await recordPlay(tx, u.id, "クラッシュ", bet.coin as Coin, bet.stake, payout, `${m.toFixed(2)}× で降りた`, { nonce: r.id, seedHash: r.seedHash });
    return { cashedAt: m, payout, stake: bet.stake, coin: bet.coin, wallets: await wallets(tx, u.id) };
  });
});
