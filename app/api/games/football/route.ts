import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { nextStream } from "@/lib/fair";
import { applyMultiplier } from "@/lib/fair-shared";
import { TEAMS, fixtures, odds, simulate, team } from "@/lib/games/football";
import { ApiError, route } from "@/lib/http";
import { coinSchema, credit, debit, recordPlay, unitsSchema, wallets } from "@/lib/wallet";

const ids = TEAMS.map((t) => t.id) as [string, ...string[]];
const body = z.object({ coin: coinSchema, bet: unitsSchema, home: z.enum(ids), away: z.enum(ids), pick: z.enum(["home", "draw", "away"]) });

export const GET = route(async () => {
  await requireUser();
  return { fixtures: fixtures(4), teams: TEAMS };
});

export const POST = route(async (req) => {
  const u = await requireUser();
  const b = body.parse(await req.json());
  if (b.home === b.away) throw new ApiError(400, "同じチーム同士の試合はありません。");
  const o = odds(b.home, b.away)[b.pick]; // オッズはサーバーで計算し直す
  return prisma.$transaction(async (tx) => {
    await debit(tx, u.id, b.coin, b.bet);
    const fair = await nextStream(tx, u.id);
    const m = simulate(fair.next, b.home, b.away);
    const result = m.gh > m.ga ? "home" : m.gh === m.ga ? "draw" : "away";
    const payout = result === b.pick ? applyMultiplier(b.bet, o) : 0n;
    await credit(tx, u.id, b.coin, payout);
    const pickName = b.pick === "draw" ? "引き分け" : `${team(b.pick === "home" ? b.home : b.away)!.name}の勝ち`;
    await recordPlay(tx, u.id, "バーチャルサッカー", b.coin, b.bet, payout, `${team(b.home)!.name} ${m.gh}-${m.ga} ${team(b.away)!.name}（${pickName} @${o}）`, fair);
    return { ...m, result, odds: o, payout, stake: b.bet, wallets: await wallets(tx, u.id) };
  });
});
