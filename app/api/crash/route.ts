import { requireUser } from "@/lib/auth";
import { currentRound } from "@/lib/crash";
import { prisma } from "@/lib/db";
import { route } from "@/lib/http";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const u = await requireUser();
  const r = await currentRound();
  const now = Date.now();
  const phase = now < r.startAt.getTime() ? "betting" : now < r.endAt.getTime() ? "running" : "crashed";
  const bets = await prisma.crashBet.findMany({ where: { roundId: r.id }, include: { user: { select: { name: true } } }, orderBy: { stake: "desc" } });
  const history = await prisma.crashRound.findMany({ where: { id: { lt: r.id } }, orderBy: { id: "desc" }, take: 12, select: { id: true, crashPoint: true, serverSeed: true, seedHash: true } });
  return {
    now,
    round: {
      id: r.id, seedHash: r.seedHash, phase, startAt: r.startAt.getTime(),
      // 終了するまではクラッシュ地点も終了時刻も送らない
      crashPoint: phase === "crashed" ? r.crashPoint : null,
      serverSeed: phase === "crashed" ? r.serverSeed : null,
      endAt: phase === "crashed" ? r.endAt.getTime() : null,
    },
    bets: bets.map((b) => ({ name: b.user.name, coin: b.coin, stake: b.stake, cashedAt: b.cashedAt, payout: b.payout, mine: b.userId === u.id, autoCashout: b.userId === u.id ? b.autoCashout : null })),
    history,
  };
});
