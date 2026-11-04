import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { route } from "@/lib/http";

export const dynamic = "force-dynamic";

// 直近10分にスロットを回した人数（ロビーの「プレイ中」表示用）
export const GET = route(async () => {
  await requireUser();
  const rows = await prisma.play.findMany({
    where: { game: "スロット", createdAt: { gte: new Date(Date.now() - 10 * 60_000) } },
    distinct: ["userId"], select: { userId: true },
  });
  return { worldBonanza: rows.length };
});
