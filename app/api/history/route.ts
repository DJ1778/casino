import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { route } from "@/lib/http";

export const GET = route(async () => {
  const u = await requireUser();
  const plays = await prisma.play.findMany({ where: { userId: u.id }, orderBy: { createdAt: "desc" }, take: 20 });
  return { plays: plays.map(({ id, game, coin, stake, payout, detail, nonce, createdAt }) => ({ id, game, coin, stake, payout, detail, nonce, createdAt })) };
});
