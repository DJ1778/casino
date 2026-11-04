import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { spin } from "@/lib/games/slots";
import { route } from "@/lib/http";
import { nextFloats } from "@/lib/fair";
import { floatsNeeded } from "@/lib/fair-shared";
import { coinSchema, credit, debit, recordPlay, unitsSchema, wallets } from "@/lib/wallet";

const body = z.object({ coin: coinSchema, bet: unitsSchema });

export const POST = route(async (req) => {
  const u = await requireUser();
  const { coin, bet } = body.parse(await req.json());
  return prisma.$transaction(async (tx) => {
    await debit(tx, u.id, coin, bet);
    const fair = await nextFloats(tx, u.id, floatsNeeded.slots);
    const r = spin(bet, fair.floats);
    await credit(tx, u.id, coin, r.payout);
    await recordPlay(tx, u.id, "スロット", coin, bet, r.payout, r.reels.join(" "), fair);
    return { ...r, stake: bet, nonce: fair.nonce, wallets: await wallets(tx, u.id) };
  });
});
