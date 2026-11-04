import { requireUser } from "@/lib/auth";
import { COINS, COIN_IDS } from "@/lib/coins";
import { prisma } from "@/lib/db";
import { route } from "@/lib/http";
import { wallets } from "@/lib/wallet";

// デモ残高を初期値に戻す（進行中のゲームは破棄）
export const POST = route(async () => {
  const u = await requireUser();
  return prisma.$transaction(async (tx) => {
    await tx.activeGame.deleteMany({ where: { userId: u.id } });
    for (const c of COIN_IDS)
      await tx.wallet.upsert({
        where: { userId_coin: { userId: u.id, coin: c } },
        update: { amount: COINS[c].start },
        create: { userId: u.id, coin: c, amount: COINS[c].start },
      });
    return { wallets: await wallets(tx, u.id) };
  });
});
