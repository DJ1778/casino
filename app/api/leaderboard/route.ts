import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { route } from "@/lib/http";

// 直近7日間のデモ収支（ドル換算）上位10人
export const GET = route(async () => {
  await requireUser();
  const since = new Date(Date.now() - 7 * 864e5);
  const rows = await prisma.play.groupBy({
    by: ["userId"],
    where: { createdAt: { gte: since } },
    _sum: { netUsd: true },
    _count: true,
    orderBy: { _sum: { netUsd: "desc" } },
    take: 10,
  });
  const users = await prisma.user.findMany({ where: { id: { in: rows.map((r) => r.userId) } }, select: { id: true, name: true } });
  return {
    rows: rows.map((r) => ({ name: users.find((u) => u.id === r.userId)?.name ?? "?", netUsd: r._sum.netUsd ?? 0, plays: r._count })),
  };
});
