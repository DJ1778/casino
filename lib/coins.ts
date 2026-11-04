// 表示は暗号資産の単位だが、すべてデモ残高。入金・出金・換金の仕組みは存在しない。
export const COIN_IDS = ["BTC", "ETH", "USDT"] as const;
export type Coin = (typeof COIN_IDS)[number];

export const COINS: Record<Coin, { dec: number; start: bigint; min: bigint; bonus: bigint; usd: number; defaultBet: bigint }> = {
  BTC: { dec: 8, start: 5_000_000n, min: 1_000n, bonus: 100_000n, usd: 68000, defaultBet: 50_000n },
  ETH: { dec: 6, start: 1_500_000n, min: 100n, bonus: 30_000n, usd: 3500, defaultBet: 10_000n },
  USDT: { dec: 2, start: 500_000n, min: 100n, bonus: 10_000n, usd: 1, defaultBet: 1_000n },
};

export function fmt(units: bigint | string, coin: Coin): string {
  let u = BigInt(units);
  const neg = u < 0n;
  if (neg) u = -u;
  const d = COINS[coin].dec;
  const s = u.toString().padStart(d + 1, "0");
  return (neg ? "-" : "") + s.slice(0, -d) + "." + s.slice(-d);
}

export function parseUnits(input: string, coin: Coin): bigint | null {
  const t = input.trim();
  if (!/^\d*(\.\d*)?$/.test(t) || t === "" || t === ".") return null;
  const d = COINS[coin].dec;
  const [i, f = ""] = t.split(".");
  return BigInt((i || "0") + f.padEnd(d, "0").slice(0, d));
}

export function toUsd(units: bigint | string, coin: Coin): number {
  return (Number(BigInt(units)) / 10 ** COINS[coin].dec) * COINS[coin].usd;
}
