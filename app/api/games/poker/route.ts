import { z } from "zod";
import { requireUser } from "@/lib/auth";
import type { Card } from "@/lib/card";
import type { Coin } from "@/lib/coins";
import { prisma } from "@/lib/db";
import { draw, shuffleCards } from "@/lib/deck";
import { nextFloats } from "@/lib/fair";
import { floatsNeeded } from "@/lib/fair-shared";
import { evaluate, rankInfo } from "@/lib/games/poker";
import { ApiError, route } from "@/lib/http";
import { coinSchema, credit, debit, recordPlay, unitsSchema, wallets } from "@/lib/wallet";

const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("deal"), coin: coinSchema, bet: unitsSchema }),
  z.object({ action: z.literal("draw"), holds: z.array(z.boolean()).length(5) }),
]);
type State = { deck: Card[]; hand: Card[]; nonce: number; seedHash: string };
const where = (userId: string) => ({ userId_game: { userId, game: "poker" } });

export const GET = route(async () => {
  const u = await requireUser();
  const g = await prisma.activeGame.findUnique({ where: where(u.id) });
  if (!g) return { status: "idle" };
  const s: State = JSON.parse(g.state);
  return { status: "holding", hand: s.hand, stake: g.stake, coin: g.coin, current: rankInfo(evaluate(s.hand)).label };
});

export const POST = route(async (req) => {
  const u = await requireUser();
  const b = body.parse(await req.json());
  return prisma.$transaction(async (tx) => {
    if (b.action === "deal") {
      if (await tx.activeGame.findUnique({ where: where(u.id) })) throw new ApiError(409, "進行中の手札があります。");
      await debit(tx, u.id, b.coin, b.bet);
      const fair = await nextFloats(tx, u.id, floatsNeeded.cards(1));
      const deck = shuffleCards(fair.floats, 1);
      const hand = [0, 1, 2, 3, 4].map(() => draw(deck));
      await tx.activeGame.create({ data: { userId: u.id, game: "poker", coin: b.coin, stake: b.bet, state: JSON.stringify({ deck, hand, nonce: fair.nonce, seedHash: fair.seedHash }) } });
      return { status: "holding", hand, stake: b.bet, coin: b.coin, current: rankInfo(evaluate(hand)).label, wallets: await wallets(tx, u.id) };
    }
    const g = await tx.activeGame.findUnique({ where: where(u.id) });
    if (!g) throw new ApiError(409, "手札がありません。ディールから始めてください。");
    const s: State = JSON.parse(g.state);
    const coin = g.coin as Coin;
    const hand = s.hand.map((c, i) => (b.holds[i] ? c : draw(s.deck)));
    const rank = evaluate(hand);
    const { label, mult } = rankInfo(rank);
    const payout = g.stake * BigInt(mult);
    await credit(tx, u.id, coin, payout);
    await recordPlay(tx, u.id, "ポーカー", coin, g.stake, payout, label, { nonce: s.nonce, seedHash: s.seedHash });
    await tx.activeGame.delete({ where: where(u.id) });
    return { status: "done", hand, rank, label, mult, payout, stake: g.stake, coin, wallets: await wallets(tx, u.id) };
  });
});
