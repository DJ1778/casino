import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { route } from "@/lib/http";

// 全ユーザーの最新ベット（表示名のみ公開）
export const GET = route(async () => {
  await requireUser();
  const rows = await prisma.play.findMany({ orderBy: { createdAt: "desc" }, take: 15, include: { user: { select: { name: true } } } });
  return {
    rows: rows.map((p) => ({
      id: p.id, name: p.user.name, game: p.game, coin: p.coin, stake: p.stake, payout: p.payout,
      mult: p.stake > 0n ? Number((p.payout * 100n) / p.stake) / 100 : 0, createdAt: p.createdAt,
    })),
  };
});
