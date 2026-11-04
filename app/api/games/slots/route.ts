import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { spin } from "@/lib/games/slots";
import { route } from "@/lib/http";
import { coinSchema, credit, debit, recordPlay, unitsSchema, wallets } from "@/lib/wallet";

const body = z.object({ coin: coinSchema, bet: unitsSchema });

export const POST = route(async (req) => {
  const u = await requireUser();
  const { coin, bet } = body.parse(await req.json());
  return prisma.$transaction(async (tx) => {
    await debit(tx, u.id, coin, bet);
    const r = spin(bet);
    await credit(tx, u.id, coin, r.payout);
    await recordPlay(tx, u.id, "スロット", coin, bet, r.payout, r.reels.join(" "));
    return { ...r, stake: bet, wallets: await wallets(tx, u.id) };
  });
});
