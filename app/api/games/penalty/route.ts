import { z } from "zod";
import { requireUser } from "@/lib/auth";
import type { Coin } from "@/lib/coins";
import { prisma, type Tx } from "@/lib/db";
import { nextStream } from "@/lib/fair";
import { applyMultiplier } from "@/lib/fair-shared";
import { KICKS, type Level, keeperPlan, multAfter } from "@/lib/games/penalty";
import { ApiError, route } from "@/lib/http";
import { coinSchema, credit, debit, recordPlay, unitsSchema, wallets } from "@/lib/wallet";

const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), coin: coinSchema, bet: unitsSchema, level: z.enum(["easy", "normal", "hard"]) }),
  z.object({ action: z.literal("kick"), zone: z.number().int().min(0).max(4) }),
  z.object({ action: z.literal("cashout") }),
]);
type State = { level: Level; plan: number[][]; kicks: { zone: number; keeper: number[]; goal: boolean }[]; nonce: number; seedHash: string };
const where = (userId: string) => ({ userId_game: { userId, game: "penalty" } });
const view = (s: State, stake: bigint, coin: string) => {
  const goals = s.kicks.filter((k) => k.goal).length;
  return { status: "playing", level: s.level, kicks: s.kicks, goals, stake, coin, mult: multAfter(s.level, goals), next: goals < KICKS ? multAfter(s.level, goals + 1) : null };
};
async function finish(tx: Tx, userId: string, coin: Coin, stake: bigint, s: State, missed: boolean) {
  const goals = s.kicks.filter((k) => k.goal).length;
  const mult = missed ? 0 : multAfter(s.level, goals);
  const payout = missed ? 0n : applyMultiplier(stake, mult);
  await credit(tx, userId, coin, payout);
  await recordPlay(tx, userId, "PKチャレンジ", coin, stake, payout, missed ? `${goals + 1}本目でセーブされた` : `${goals}本成功 ${mult}×`, s);
  await tx.activeGame.delete({ where: where(userId) });
  return { ...view(s, stake, coin), status: "done", missed, mult, payout, wallets: await wallets(tx, userId) };
}

export const GET = route(async () => {
  const u = await requireUser();
  const g = await prisma.activeGame.findUnique({ where: where(u.id) });
  return g ? view(JSON.parse(g.state), g.stake, g.coin) : { status: "idle" };
});

export const POST = route(async (req) => {
  const u = await requireUser();
  const b = body.parse(await req.json());
  return prisma.$transaction(async (tx) => {
    if (b.action === "start") {
      if (await tx.activeGame.findUnique({ where: where(u.id) })) throw new ApiError(409, "進行中のゲームがあります。");
      await debit(tx, u.id, b.coin, b.bet);
      const fair = await nextStream(tx, u.id);
      const s: State = { level: b.level, plan: keeperPlan(fair.next, b.level), kicks: [], nonce: fair.nonce, seedHash: fair.seedHash };
      await tx.activeGame.create({ data: { userId: u.id, game: "penalty", coin: b.coin, stake: b.bet, state: JSON.stringify(s) } });
      return { ...view(s, b.bet, b.coin), wallets: await wallets(tx, u.id) };
    }
    const g = await tx.activeGame.findUnique({ where: where(u.id) });
    if (!g) throw new ApiError(409, "進行中のゲームがありません。");
    const s: State = JSON.parse(g.state);
    const coin = g.coin as Coin;
    if (b.action === "cashout") {
      if (!s.kicks.some((k) => k.goal)) throw new ApiError(400, "1本以上決めてから受け取ってください。");
      return finish(tx, u.id, coin, g.stake, s, false);
    }
    const keeper = s.plan[s.kicks.length];
    const goal = !keeper.includes(b.zone);
    s.kicks.push({ zone: b.zone, keeper, goal });
    if (!goal) return finish(tx, u.id, coin, g.stake, s, true);
    if (s.kicks.length >= KICKS) return finish(tx, u.id, coin, g.stake, s, false);
    await tx.activeGame.update({ where: where(u.id), data: { state: JSON.stringify(s) } });
    return view(s, g.stake, coin);
  });
});
