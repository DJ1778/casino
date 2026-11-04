import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { currentRound } from "@/lib/crash";
import { prisma } from "@/lib/db";
import { ApiError, route } from "@/lib/http";
import { coinSchema, debit, unitsSchema, wallets } from "@/lib/wallet";

const body = z.object({ coin: coinSchema, bet: unitsSchema, autoCashout: z.number().min(1.01).max(1000).nullable() });

export const POST = route(async (req) => {
  const u = await requireUser();
  const b = body.parse(await req.json());
  const r = await currentRound();
  if (Date.now() > r.startAt.getTime() - 300) throw new ApiError(409, "このラウンドの受付は終わりました。次のラウンドでベットしてください。");
  return prisma.$transaction(async (tx) => {
    if (await tx.crashBet.findUnique({ where: { roundId_userId: { roundId: r.id, userId: u.id } } })) throw new ApiError(409, "このラウンドにはもうベットしています。");
    await debit(tx, u.id, b.coin, b.bet);
    await tx.crashBet.create({ data: { roundId: r.id, userId: u.id, coin: b.coin, stake: b.bet, autoCashout: b.autoCashout ? Math.floor(b.autoCashout * 100) / 100 : null } });
    return { ok: true, roundId: r.id, wallets: await wallets(tx, u.id) };
  });
});
