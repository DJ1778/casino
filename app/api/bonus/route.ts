import { requireUser } from "@/lib/auth";
import { COINS, COIN_IDS } from "@/lib/coins";
import { prisma } from "@/lib/db";
import { ApiError, route } from "@/lib/http";
import { credit, wallets } from "@/lib/wallet";

export const POST = route(async () => {
  const u = await requireUser();
  return prisma.$transaction(async (tx) => {
    const cutoff = new Date(Date.now() - 864e5);
    const r = await tx.user.updateMany({
      where: { id: u.id, OR: [{ lastBonusAt: null }, { lastBonusAt: { lt: cutoff } }] },
      data: { lastBonusAt: new Date() },
    });
    if (r.count === 0) throw new ApiError(429, "デイリーボーナスは24時間に1回受け取れます。");
    for (const c of COIN_IDS) await credit(tx, u.id, c, COINS[c].bonus);
    return { wallets: await wallets(tx, u.id), bonusAvailableAt: Date.now() + 864e5 };
  });
});
