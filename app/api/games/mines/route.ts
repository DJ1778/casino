import { z } from "zod";
import { requireUser } from "@/lib/auth";
import type { Coin } from "@/lib/coins";
import { prisma, type Tx } from "@/lib/db";
import { nextFloats } from "@/lib/fair";
import { applyMultiplier, floatsNeeded, minePositions, minesMultiplier } from "@/lib/fair-shared";
import { ApiError, route } from "@/lib/http";
import { coinSchema, credit, debit, recordPlay, unitsSchema, wallets } from "@/lib/wallet";

const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), coin: coinSchema, bet: unitsSchema, mines: z.number().int().min(1).max(24) }),
  z.object({ action: z.literal("reveal"), tile: z.number().int().min(0).max(24) }),
  z.object({ action: z.literal("cashout") }),
]);
type State = { mines: number; positions: number[]; picks: number[]; nonce: number; seedHash: string };
const where = (userId: string) => ({ userId_game: { userId, game: "mines" } });

const view = (s: State, stake: bigint, coin: string) => ({
  status: "playing",
  mines: s.mines,
  picks: s.picks,
  stake,
  coin,
  multiplier: minesMultiplier(s.mines, s.picks.length),
  next: s.picks.length < 25 - s.mines ? minesMultiplier(s.mines, s.picks.length + 1) : null,
});

async function finish(tx: Tx, userId: string, coin: Coin, stake: bigint, s: State, hitMine: number | null) {
  const mult = hitMine === null ? minesMultiplier(s.mines, s.picks.length) : 0;
  const payout = hitMine === null ? applyMultiplier(stake, mult) : 0n;
  await credit(tx, userId, coin, payout);
  await recordPlay(tx, userId, "マインズ", coin, stake, payout,
    hitMine === null ? `${s.picks.length}マス成功 ${mult}×（地雷${s.mines}）` : `${s.picks.length}マス目で地雷（地雷${s.mines}）`, s);
  await tx.activeGame.delete({ where: where(userId) });
  return { status: "done", mines: s.mines, picks: s.picks, positions: s.positions, hitMine, multiplier: mult, payout, stake, coin, nonce: s.nonce, wallets: await wallets(tx, userId) };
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
      const fair = await nextFloats(tx, u.id, floatsNeeded.mines);
      const s: State = { mines: b.mines, positions: minePositions(fair.floats, b.mines), picks: [], nonce: fair.nonce, seedHash: fair.seedHash };
      await tx.activeGame.create({ data: { userId: u.id, game: "mines", coin: b.coin, stake: b.bet, state: JSON.stringify(s) } });
      return { ...view(s, b.bet, b.coin), wallets: await wallets(tx, u.id) };
    }
    const g = await tx.activeGame.findUnique({ where: where(u.id) });
    if (!g) throw new ApiError(409, "進行中のゲームがありません。");
    const s: State = JSON.parse(g.state);
    const coin = g.coin as Coin;
    if (b.action === "cashout") {
      if (s.picks.length === 0) throw new ApiError(400, "1マス以上開けてから受け取ってください。");
      return finish(tx, u.id, coin, g.stake, s, null);
    }
    if (s.picks.includes(b.tile)) throw new ApiError(400, "そのマスはもう開いています。");
    if (s.positions.includes(b.tile)) return finish(tx, u.id, coin, g.stake, s, b.tile);
    s.picks.push(b.tile);
    if (s.picks.length === 25 - s.mines) return finish(tx, u.id, coin, g.stake, s, null);
    await tx.activeGame.update({ where: where(u.id), data: { state: JSON.stringify(s) } });
    return view(s, g.stake, coin);
  });
});
