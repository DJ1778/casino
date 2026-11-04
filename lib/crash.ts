import "server-only";
import { createHmac } from "node:crypto";
import type { Coin } from "./coins";
import { prisma, type Tx } from "./db";
import { newServerSeed, sha256 } from "./fair";
import { applyMultiplier, crashPointFrom, crashTimeFor, floatsFromBytes, hmacMessage } from "./fair-shared";
import { credit, recordPlay } from "./wallet";

export const BET_MS = 7000;   // ベット受付
export const PAUSE_MS = 3000; // クラッシュ後の休憩

const crashFor = (seed: string, id: number) =>
  crashPointFrom(floatsFromBytes(createHmac("sha256", seed).update(hmacMessage("crash", id, 0)).digest())[0]);

async function settle(tx: Tx, roundId: number) {
  const r = await tx.crashRound.updateMany({ where: { id: roundId, settled: false }, data: { settled: true } });
  if (!r.count) return;
  const round = await tx.crashRound.findUniqueOrThrow({ where: { id: roundId }, include: { bets: true } });
  for (const b of round.bets) {
    if (b.cashedAt !== null) continue;
    const won = b.autoCashout !== null && b.autoCashout <= round.crashPoint;
    const payout = won ? applyMultiplier(b.stake, b.autoCashout!) : 0n;
    await tx.crashBet.update({ where: { id: b.id }, data: { cashedAt: won ? b.autoCashout : null, payout } });
    await credit(tx, b.userId, b.coin as Coin, payout);
    await recordPlay(tx, b.userId, "クラッシュ", b.coin as Coin, b.stake, payout,
      won ? `自動で ${b.autoCashout!.toFixed(2)}× で降りた（${round.crashPoint.toFixed(2)}× でクラッシュ）` : `${round.crashPoint.toFixed(2)}× でクラッシュ`,
      { nonce: round.id, seedHash: round.seedHash });
  }
}

/** 今のラウンドを返す。前のラウンドが終わって休憩も過ぎていれば、精算して次を作る */
export async function currentRound() {
  const now = Date.now();
  const last = await prisma.crashRound.findFirst({ orderBy: { id: "desc" } });
  if (last && now < last.endAt.getTime() + PAUSE_MS) {
    if (now >= last.endAt.getTime() && !last.settled) await prisma.$transaction((tx) => settle(tx, last.id));
    return last;
  }
  if (last && !last.settled) await prisma.$transaction((tx) => settle(tx, last.id));
  const prevId = last?.id ?? 0;
  try {
    return await prisma.$transaction(async (tx) => {
      const serverSeed = newServerSeed();
      const created = await tx.crashRound.create({
        data: { prevId, serverSeed, seedHash: sha256(serverSeed), crashPoint: 1, startAt: new Date(now + BET_MS), endAt: new Date(now + BET_MS) },
      });
      const crashPoint = crashFor(serverSeed, created.id);
      return tx.crashRound.update({
        where: { id: created.id },
        data: { crashPoint, endAt: new Date(now + BET_MS + crashTimeFor(crashPoint)) },
      });
    });
  } catch {
    // 別のリクエストが先に作った
    return prisma.crashRound.findFirstOrThrow({ orderBy: { id: "desc" } });
  }
}

export { settle as settleCrashRound };
