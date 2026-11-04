import type { ReactNode } from "react";
import type { Coin } from "@/lib/coins";
export type Wallets = Record<Coin, string>;
export type GameProps = {
  coin: Coin;
  bet: bigint;
  /** ベット額の入力欄（各ゲームの左パネルに置く） */
  betField: ReactNode;
  /** 残高を更新。settled=true なら履歴とランキングも読み直す */
  update: (w: Wallets | null, settled?: boolean) => void;
};
export type Msg = { text: string; tone?: "win" | "lose" | "" };
export const tone = (stake: bigint | string, payout: bigint | string): "win" | "lose" | "" => {
  const s = BigInt(stake), p = BigInt(payout);
  return p > s ? "win" : p < s ? "lose" : "";
};

/** 演出が終わるまでは勝ち分を見せない：サーバーが返した最終残高から払い戻し分を引いた残高 */
export const beforePayout = (w: Wallets, coin: Coin, payout: bigint | string | undefined | null): Wallets =>
  ({ ...w, [coin]: (BigInt(w[coin]) - BigInt(payout ?? 0)).toString() });
