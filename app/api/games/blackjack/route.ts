import { z } from "zod";
import { requireUser } from "@/lib/auth";
import type { Coin } from "@/lib/coins";
import { prisma, type Tx } from "@/lib/db";
import { draw } from "@/lib/deck";
import { BJ_LABEL, bjPayout, dealerPlay, handValue, naturalResult, newRound, type BJResult, type BJState } from "@/lib/games/blackjack";
import { ApiError, route } from "@/lib/http";
import { nextFloats } from "@/lib/fair";
import { floatsNeeded } from "@/lib/fair-shared";
import { coinSchema, credit, debit, recordPlay, unitsSchema, wallets } from "@/lib/wallet";

const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("deal"), coin: coinSchema, bet: unitsSchema }),
  z.object({ action: z.enum(["hit", "stand", "double"]) }),
]);

const where = (userId: string) => ({ userId_game: { userId, game: "blackjack" } });

function view(s: BJState, stake: bigint, done: { result: BJResult; payout: bigint } | null) {
  return {
    status: done ? "done" : "playing",
    player: s.p,
    dealer: done ? s.d : [s.d[0], null],
    playerValue: handValue(s.p),
    dealerValue: done ? handValue(s.d) : handValue([s.d[0]]),
    stake,
    canDouble: !done && s.p.length === 2,
    result: done?.result,
    resultLabel: done ? BJ_LABEL[done.result] : undefined,
    payout: done?.payout,
  };
}

async function settle(tx: Tx, userId: string, coin: Coin, stake: bigint, s: BJState, result: BJResult) {
  const payout = bjPayout(stake, result);
  await credit(tx, userId, coin, payout);
  await recordPlay(tx, userId, "ブラックジャック", coin, stake, payout, `${BJ_LABEL[result]} ${handValue(s.p)}対${handValue(s.d)}`, s.nonce !== undefined ? { nonce: s.nonce, seedHash: s.seedHash! } : undefined);
  await tx.activeGame.deleteMany({ where: { userId, game: "blackjack" } });
  return { ...view(s, stake, { result, payout }), coin, wallets: await wallets(tx, userId) };
}

export const GET = route(async () => {
  const u = await requireUser();
  const g = await prisma.activeGame.findUnique({ where: where(u.id) });
  return g ? { ...view(JSON.parse(g.state), g.stake, null), coin: g.coin } : { status: "idle" };
});

export const POST = route(async (req) => {
  const u = await requireUser();
  const b = body.parse(await req.json());
  return prisma.$transaction(async (tx) => {
    if (b.action === "deal") {
      if (await tx.activeGame.findUnique({ where: where(u.id) })) throw new ApiError(409, "進行中のゲームがあります。");
      await debit(tx, u.id, b.coin, b.bet);
      const fair = await nextFloats(tx, u.id, floatsNeeded.cards(6));
      const s = { ...newRound(fair.floats), nonce: fair.nonce, seedHash: fair.seedHash };
      const nat = naturalResult(s);
      if (nat) return settle(tx, u.id, b.coin, b.bet, s, nat);
      await tx.activeGame.create({ data: { userId: u.id, game: "blackjack", coin: b.coin, stake: b.bet, state: JSON.stringify(s) } });
      return { ...view(s, b.bet, null), coin: b.coin, wallets: await wallets(tx, u.id) };
    }

    const g = await tx.activeGame.findUnique({ where: where(u.id) });
    if (!g) throw new ApiError(409, "進行中のゲームがありません。ディールから始めてください。");
    const s: BJState = JSON.parse(g.state);
    const coin = g.coin as Coin;
    let stake = g.stake;

    if (b.action === "double") {
      if (s.p.length !== 2) throw new ApiError(400, "ダブルは最初の2枚のときだけできます。");
      await debit(tx, u.id, coin, stake);
      stake *= 2n;
      s.p.push(draw(s.deck));
      return settle(tx, u.id, coin, stake, s, handValue(s.p) > 21 ? "bust" : dealerPlay(s));
    }
    if (b.action === "stand") return settle(tx, u.id, coin, stake, s, dealerPlay(s));

    s.p.push(draw(s.deck));
    const v = handValue(s.p);
    if (v > 21) return settle(tx, u.id, coin, stake, s, "bust");
    if (v === 21) return settle(tx, u.id, coin, stake, s, dealerPlay(s));
    await tx.activeGame.update({ where: where(u.id), data: { state: JSON.stringify(s) } });
    return { ...view(s, stake, null), coin, wallets: await wallets(tx, u.id) };
  });
});
