import { z } from "zod";
import { requireUser } from "@/lib/auth";
import type { Card } from "@/lib/card";
import type { Coin } from "@/lib/coins";
import { prisma } from "@/lib/db";
import { draw, shuffleCards } from "@/lib/deck";
import { nextFloats } from "@/lib/fair";
import { floatsNeeded } from "@/lib/fair-shared";
import { ANTE_PAY, HAND_JA, best7, qualifies } from "@/lib/games/holdem";
import { ApiError, route } from "@/lib/http";
import { coinSchema, credit, debit, recordPlay, unitsSchema, wallets } from "@/lib/wallet";

const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("deal"), coin: coinSchema, bet: unitsSchema }),
  z.object({ action: z.enum(["call", "fold"]) }),
]);
type State = { p: Card[]; d: Card[]; board: Card[]; nonce: number; seedHash: string };
const where = (userId: string) => ({ userId_game: { userId, game: "holdem" } });

const view = (s: State, ante: bigint, coin: string) => ({
  status: "playing", player: s.p, dealer: [null, null], board: s.board.slice(0, 3), ante, coin,
  playerHand: HAND_JA[best7([...s.p, ...s.board.slice(0, 3)]).cat],
});

export const GET = route(async () => {
  const u = await requireUser();
  const g = await prisma.activeGame.findUnique({ where: where(u.id) });
  return g ? view(JSON.parse(g.state), g.stake, g.coin) : { status: "idle" };
});

export const POST = route(async (req) => {
  const u = await requireUser();
  const b = body.parse(await req.json());
  return prisma.$transaction(async (tx) => {
    if (b.action === "deal") {
      if (await tx.activeGame.findUnique({ where: where(u.id) })) throw new ApiError(409, "進行中のゲームがあります。");
      await debit(tx, u.id, b.coin, b.bet);
      const fair = await nextFloats(tx, u.id, floatsNeeded.cards(1));
      const deck = shuffleCards(fair.floats, 1);
      // 配る順：プレイヤー、ディーラー、プレイヤー、ディーラー、フロップ3枚、ターン、リバー
      const p1 = draw(deck), d1 = draw(deck), p2 = draw(deck), d2 = draw(deck);
      const s: State = { p: [p1, p2], d: [d1, d2], board: [0, 1, 2, 3, 4].map(() => draw(deck)), nonce: fair.nonce, seedHash: fair.seedHash };
      await tx.activeGame.create({ data: { userId: u.id, game: "holdem", coin: b.coin, stake: b.bet, state: JSON.stringify(s) } });
      return { ...view(s, b.bet, b.coin), wallets: await wallets(tx, u.id) };
    }
    const g = await tx.activeGame.findUnique({ where: where(u.id) });
    if (!g) throw new ApiError(409, "進行中のゲームがありません。ディールから始めてください。");
    const s: State = JSON.parse(g.state);
    const coin = g.coin as Coin, ante = g.stake;
    const ph = best7([...s.p, ...s.board]), dh = best7([...s.d, ...s.board]);
    let stake = ante, payout = 0n, result: string;
    if (b.action === "fold") {
      result = "フォールド";
    } else {
      await debit(tx, u.id, coin, ante * 2n);
      stake = ante * 3n;
      const call = ante * 2n;
      const anteWin = ante + ante * BigInt(ANTE_PAY[ph.cat] ?? 1);
      if (!qualifies(dh)) { payout = anteWin + call; result = "ディーラー不成立"; }
      else if (ph.score > dh.score) { payout = anteWin + call * 2n; result = "勝ち"; }
      else if (ph.score === dh.score) { payout = ante + call; result = "引き分け"; }
      else { result = "負け"; }
    }
    await credit(tx, u.id, coin, payout);
    await recordPlay(tx, u.id, "ホールデム", coin, stake, payout, `${result}（${HAND_JA[ph.cat]} 対 ${HAND_JA[dh.cat]}）`, { nonce: s.nonce, seedHash: s.seedHash });
    await tx.activeGame.delete({ where: where(u.id) });
    return {
      status: "done", player: s.p, dealer: s.d, board: s.board, ante, coin, stake, payout, result, folded: b.action === "fold",
      playerHand: HAND_JA[ph.cat], dealerHand: HAND_JA[dh.cat], dealerQualified: qualifies(dh),
      playerBest: ph.five, dealerBest: dh.five, wallets: await wallets(tx, u.id),
    };
  });
});
