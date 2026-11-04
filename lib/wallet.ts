import "server-only";
import { z } from "zod";
import { COINS, COIN_IDS, fmt, toUsd, type Coin } from "./coins";
import type { Tx } from "./db";
import { ApiError } from "./http";

export const coinSchema = z.enum(COIN_IDS);
export const unitsSchema = z.string().regex(/^\d{1,30}$/).transform((s) => BigInt(s));

export async function debit(tx: Tx, userId: string, coin: Coin, amount: bigint) {
  if (amount < COINS[coin].min) throw new ApiError(400, `最小ベットは ${fmt(COINS[coin].min, coin)} ${coin} です。`);
  const r = await tx.wallet.updateMany({
    where: { userId, coin, amount: { gte: amount } },
    data: { amount: { decrement: amount } },
  });
  if (r.count === 0) throw new ApiError(400, "デモ残高が足りません。");
}

export async function credit(tx: Tx, userId: string, coin: Coin, amount: bigint) {
  if (amount > 0n) await tx.wallet.update({ where: { userId_coin: { userId, coin } }, data: { amount: { increment: amount } } });
}

export async function recordPlay(tx: Tx, userId: string, game: string, coin: Coin, stake: bigint, payout: bigint, detail: string, fair?: { nonce: number; seedHash: string }) {
  await tx.play.create({ data: { userId, game, coin, stake, payout, detail, netUsd: toUsd(payout - stake, coin), nonce: fair?.nonce, seedHash: fair?.seedHash } });
}

export async function wallets(tx: Tx, userId: string) {
  const rows = await tx.wallet.findMany({ where: { userId } });
  return Object.fromEntries(COIN_IDS.map((c) => [c, (rows.find((r) => r.coin === c)?.amount ?? 0n).toString()])) as Record<Coin, string>;
}

export function startingWallets() {
  return COIN_IDS.map((coin) => ({ coin, amount: COINS[coin].start }));
}
