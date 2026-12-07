import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { playBaccarat } from "@/lib/games/baccarat";
import { ApiError, route } from "@/lib/http";
import { nextFloats } from "@/lib/fair";
import { floatsNeeded } from "@/lib/fair-shared";
import { coinSchema, credit, debit, recordPlay, unitsSchema, wallets } from "@/lib/wallet";

const body = z.object({ coin: coinSchema, bets: z.object({ player: unitsSchema, banker: unitsSchema, tie: unitsSchema, ppair: unitsSchema.optional(), bpair: unitsSchema.optional() }) });
const NAME = { player: "プレイヤー", banker: "バンカー", tie: "タイ" } as const;

export const POST = route(async (req) => {
  const u = await requireUser();
  const { coin, bets } = body.parse(await req.json());
  const stake = bets.player + bets.banker + bets.tie + (bets.ppair ?? 0n) + (bets.bpair ?? 0n);
  if (stake === 0n) throw new ApiError(400, "プレイヤー・バンカー・タイのどれかにチップを置いてください。");
  return prisma.$transaction(async (tx) => {
    await debit(tx, u.id, coin, stake);
    const fair = await nextFloats(tx, u.id, floatsNeeded.cards(8));
    const r = playBaccarat(bets, fair.floats);
    await credit(tx, u.id, coin, r.payout);
    await recordPlay(tx, u.id, "バカラ", coin, stake, r.payout, `${NAME[r.winner]}の勝ち ${r.playerTotal}-${r.bankerTotal}`, fair);
    return { ...r, stake, nonce: fair.nonce, wallets: await wallets(tx, u.id) };
  });
});
