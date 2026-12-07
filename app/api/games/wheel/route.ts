import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { nextStream } from "@/lib/fair";
import { SEGMENTS, SEG_LABEL, type Seg, spinWheel } from "@/lib/games/wheel";
import { ApiError, route } from "@/lib/http";
import { coinSchema, credit, debit, recordPlay, unitsSchema, wallets } from "@/lib/wallet";

const body = z.object({ coin: coinSchema, bets: z.record(z.enum(SEGMENTS), unitsSchema) });

export const POST = route(async (req) => {
  const u = await requireUser();
  const { coin, bets } = body.parse(await req.json());
  const stake = Object.values(bets).reduce((a, b) => a + b, 0n);
  if (stake === 0n) throw new ApiError(400, "賭け先にチップを置いてください。");
  return prisma.$transaction(async (tx) => {
    await debit(tx, u.id, coin, stake);
    const fair = await nextStream(tx, u.id);
    const r = spinWheel(fair.next, bets as Partial<Record<Seg, bigint>>);
    await credit(tx, u.id, coin, r.payout);
    await recordPlay(tx, u.id, "Lucky Wheel Show", coin, stake, r.payout, `${SEG_LABEL[r.seg]}${r.mult > 1 && r.seg !== "1" ? ` ×${r.mult}` : ""}`, fair);
    return { ...r, wallets: await wallets(tx, u.id) };
  });
});
