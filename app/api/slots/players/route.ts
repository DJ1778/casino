import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { route } from "@/lib/http";
import { SLOTS } from "@/lib/slots";

export const dynamic = "force-dynamic";

// 直近10分に各スロットを回した人数（ロビーの「プレイ中」表示用）
export const GET = route(async () => {
  await requireUser();
  const since = new Date(Date.now() - 10 * 60_000);
  const out: Record<string, number> = {};
  for (const g of Object.values(SLOTS)) {
    const rows = await prisma.play.findMany({ where: { game: g.META.name, createdAt: { gte: since } }, distinct: ["userId"], select: { userId: true } });
    out[g.META.id] = rows.length;
  }
  return out;
});
