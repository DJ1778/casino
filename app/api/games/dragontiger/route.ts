import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { nextFloats } from "@/lib/fair";
import { floatsNeeded } from "@/lib/fair-shared";
import { playDT } from "@/lib/games/dragontiger";
import { ApiError, route } from "@/lib/http";
import { coinSchema, credit, debit, recordPlay, unitsSchema, wallets } from "@/lib/wallet";

const body = z.object({ coin: coinSchema, bets: z.object({ dragon: unitsSchema, tiger: unitsSchema, tie: unitsSchema, suited: unitsSchema }) });
const NAME = { dragon: "ドラゴン", tiger: "タイガー", tie: "タイ" } as const;

export const POST = route(async (req) => {
  const u = await requireUser();
  const { coin, bets } = body.parse(await req.json());
  const stake = bets.dragon + bets.tiger + bets.tie + bets.suited;
  if (stake === 0n) throw new ApiError(400, "賭け先にチップを置いてください。");
  return prisma.$transaction(async (tx) => {
    await debit(tx, u.id, coin, stake);
    const fair = await nextFloats(tx, u.id, floatsNeeded.cards(8));
    const r = playDT(fair.floats, bets);
    await credit(tx, u.id, coin, r.payout);
    await recordPlay(tx, u.id, "ドラゴンタイガー", coin, stake, r.payout, `${NAME[r.winner]}${r.suited ? "（スーテッド）" : ""}`, fair);
    return { ...r, stake, wallets: await wallets(tx, u.id) };
  });
});
