import type { Coin } from "@/lib/coins";
export type Wallets = Record<Coin, string>;
export type GameProps = {
  coin: Coin;
  bet: bigint;
  /** 残高を更新。settled=true なら履歴とランキングも読み直す */
  update: (w: Wallets, settled?: boolean) => void;
};
export type Msg = { text: string; tone?: "win" | "lose" | "" };
export const tone = (stake: bigint | string, payout: bigint | string): "win" | "lose" | "" => {
  const s = BigInt(stake), p = BigInt(payout);
  return p > s ? "win" : p < s ? "lose" : "";
};
