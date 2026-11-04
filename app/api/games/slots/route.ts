import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { nextStream } from "@/lib/fair";
import { applyMultiplier } from "@/lib/fair-shared";
import { BUY_COST, playBonanza } from "@/lib/games/bonanza";
import { route } from "@/lib/http";
import { coinSchema, credit, debit, recordPlay, unitsSchema, wallets } from "@/lib/wallet";

const body = z.object({ coin: coinSchema, bet: unitsSchema, ante: z.boolean().optional(), buy: z.enum(["fs", "super"]).nullable().optional() });

export const POST = route(async (req) => {
  const u = await requireUser();
  const { coin, bet, ante, buy } = body.parse(await req.json());
  // 実際に払う額：アンテベットは1.25倍、機能購入はベットの100倍／500倍
  const stake = buy ? bet * BigInt(BUY_COST[buy]) : ante ? (bet * 5n) / 4n : bet;
  return prisma.$transaction(async (tx) => {
    await debit(tx, u.id, coin, stake);
    const fair = await nextStream(tx, u.id);
    const r = playBonanza(fair.next, { ante, buy });
    // 配当は基本ベットに対する倍率で計算（アンテや購入額ではなく）
    const payout = applyMultiplier(bet, r.total);
    await credit(tx, u.id, coin, payout);
    const kind = buy === "super" ? "スーパーFS購入 " : buy === "fs" ? "FS購入 " : ante ? "アンテ " : "";
    const detail = kind + (r.capped ? "カンスト 100000×" : r.total > 0 ? `${r.total}×${r.freeAwarded ? `（フリースピン${r.spins.length - 1}回）` : ""}` : "ハズレ");
    await recordPlay(tx, u.id, "スロット", coin, stake, payout, detail, fair);
    return { ...r, payout, stake, bet, nonce: fair.nonce, wallets: await wallets(tx, u.id) };
  }, { timeout: 15000 });
});
