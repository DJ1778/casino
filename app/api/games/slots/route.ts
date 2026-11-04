import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { nextStream } from "@/lib/fair";
import { applyMultiplier } from "@/lib/fair-shared";
import { playBonanza } from "@/lib/games/bonanza";
import { route } from "@/lib/http";
import { coinSchema, credit, debit, recordPlay, unitsSchema, wallets } from "@/lib/wallet";

const body = z.object({ coin: coinSchema, bet: unitsSchema });

export const POST = route(async (req) => {
  const u = await requireUser();
  const { coin, bet } = body.parse(await req.json());
  return prisma.$transaction(async (tx) => {
    await debit(tx, u.id, coin, bet);
    const fair = await nextStream(tx, u.id);
    const r = playBonanza(fair.next);
    const payout = applyMultiplier(bet, r.total);
    await credit(tx, u.id, coin, payout);
    const detail = r.capped ? "カンスト 100000×" : r.total > 0 ? `${r.total}×${r.freeAwarded ? `（フリースピン${r.spins.length - 1}回）` : ""}` : "ハズレ";
    await recordPlay(tx, u.id, "スロット", coin, bet, payout, detail, fair);
    return { ...r, payout, stake: bet, nonce: fair.nonce, wallets: await wallets(tx, u.id) };
  }, { timeout: 15000 });
});
