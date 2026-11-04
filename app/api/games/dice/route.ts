import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { nextFloats } from "@/lib/fair";
import { applyMultiplier, diceMultiplier, diceRoll, diceWins, floatsNeeded } from "@/lib/fair-shared";
import { route } from "@/lib/http";
import { coinSchema, credit, debit, recordPlay, unitsSchema, wallets } from "@/lib/wallet";

const body = z.object({ coin: coinSchema, bet: unitsSchema, target: z.number().min(2).max(98), over: z.boolean() });

export const POST = route(async (req) => {
  const u = await requireUser();
  const b = body.parse(await req.json());
  const target = Math.round(b.target * 100) / 100;
  return prisma.$transaction(async (tx) => {
    await debit(tx, u.id, b.coin, b.bet);
    const fair = await nextFloats(tx, u.id, floatsNeeded.dice);
    const roll = diceRoll(fair.floats[0]);
    const mult = diceMultiplier(target, b.over);
    const win = diceWins(roll, target, b.over);
    const payout = win ? applyMultiplier(b.bet, mult) : 0n;
    await credit(tx, u.id, b.coin, payout);
    await recordPlay(tx, u.id, "ダイス", b.coin, b.bet, payout, `${roll.toFixed(2)}（${b.over ? ">" : "<"}${target.toFixed(2)}）`, fair);
    return { roll, win, mult, payout, stake: b.bet, nonce: fair.nonce, wallets: await wallets(tx, u.id) };
  });
});
