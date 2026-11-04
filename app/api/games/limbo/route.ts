import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { nextFloats } from "@/lib/fair";
import { applyMultiplier, floatsNeeded, limboResult } from "@/lib/fair-shared";
import { route } from "@/lib/http";
import { coinSchema, credit, debit, recordPlay, unitsSchema, wallets } from "@/lib/wallet";

const body = z.object({ coin: coinSchema, bet: unitsSchema, target: z.number().min(1.01).max(1_000_000) });

export const POST = route(async (req) => {
  const u = await requireUser();
  const b = body.parse(await req.json());
  const target = Math.floor(b.target * 100) / 100;
  return prisma.$transaction(async (tx) => {
    await debit(tx, u.id, b.coin, b.bet);
    const fair = await nextFloats(tx, u.id, floatsNeeded.limbo);
    const result = limboResult(fair.floats[0]);
    const win = result >= target;
    const payout = win ? applyMultiplier(b.bet, target) : 0n;
    await credit(tx, u.id, b.coin, payout);
    await recordPlay(tx, u.id, "リンボ", b.coin, b.bet, payout, `${result.toFixed(2)}×（目標 ${target.toFixed(2)}×）`, fair);
    return { result, target, win, payout, stake: b.bet, nonce: fair.nonce, wallets: await wallets(tx, u.id) };
  });
});
