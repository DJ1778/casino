import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { nextFloats } from "@/lib/fair";
import { PLINKO_RISK, PLINKO_TABLE, applyMultiplier, floatsNeeded, plinkoPath, type PlinkoRows } from "@/lib/fair-shared";
import { route } from "@/lib/http";
import { coinSchema, credit, debit, recordPlay, unitsSchema, wallets } from "@/lib/wallet";

const body = z.object({ coin: coinSchema, bet: unitsSchema, rows: z.union([z.literal(8), z.literal(12), z.literal(16)]), risk: z.enum(PLINKO_RISK) });
const RISK_JA = { low: "低", medium: "中", high: "高" } as const;

export const POST = route(async (req) => {
  const u = await requireUser();
  const b = body.parse(await req.json());
  return prisma.$transaction(async (tx) => {
    await debit(tx, u.id, b.coin, b.bet);
    const fair = await nextFloats(tx, u.id, floatsNeeded.plinko);
    const path = plinkoPath(fair.floats, b.rows);
    const bin = path.reduce<number>((a, d) => a + d, 0);
    const mult = PLINKO_TABLE[b.rows as PlinkoRows][b.risk][bin];
    const payout = applyMultiplier(b.bet, mult);
    await credit(tx, u.id, b.coin, payout);
    await recordPlay(tx, u.id, "プリンコ", b.coin, b.bet, payout, `${mult}×（${b.rows}段・リスク${RISK_JA[b.risk]}）`, fair);
    return { path, bin, mult, payout, stake: b.bet, nonce: fair.nonce, wallets: await wallets(tx, u.id) };
  });
});
