import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { nextStream } from "@/lib/fair";
import { applyMultiplier } from "@/lib/fair-shared";
import { ApiError, json, route } from "@/lib/http";
import { SLOTS } from "@/lib/slots";
import { coinSchema, credit, debit, recordPlay, unitsSchema, wallets } from "@/lib/wallet";

const body = z.object({ coin: coinSchema, bet: unitsSchema, ante: z.boolean().optional(), buy: z.string().max(20).nullable().optional() });

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return route(async () => {
    const game = SLOTS[id];
    if (!game) throw new ApiError(404, "そのスロットは見つかりません。");
    const u = await requireUser();
    const { coin, bet, ante, buy } = body.parse(await req.json());
    const buyOpt = buy ? game.META.buys.find((b) => b.id === buy) : null;
    if (buy && !buyOpt) throw new ApiError(400, "その機能は購入できません。");
    const useAnte = !!ante && !buyOpt && !!game.META.ante;
    // 実際に払う額：機能購入はベットの○倍、アンテはベット×係数（配当は基本ベットに対する倍率）
    const stake = buyOpt ? bet * BigInt(buyOpt.cost) : useAnte ? (bet * BigInt(Math.round(game.META.ante!.factor * 100))) / 100n : bet;
    return prisma.$transaction(async (tx) => {
      await debit(tx, u.id, coin, stake);
      const fair = await nextStream(tx, u.id);
      const r = game.play(fair.next, { ante: useAnte, buy: buyOpt?.id ?? null });
      const payout = applyMultiplier(bet, r.total);
      await credit(tx, u.id, coin, payout);
      const kind = buyOpt ? `${buyOpt.label}購入 ` : useAnte ? `${game.META.ante!.label} ` : "";
      const detail = kind + (r.capped ? `カンスト ${game.META.maxWin}×` : r.total > 0 ? `${r.total}×${r.freeAwarded ? "（フリースピン）" : ""}` : "ハズレ");
      await recordPlay(tx, u.id, game.META.name, coin, stake, payout, detail, fair);
      return { ...r, maxWin: game.META.maxWin, payout, stake, bet, nonce: fair.nonce, wallets: await wallets(tx, u.id) };
    }, { timeout: 15000 });
  })(req);
}

// ゲームの設定（購入メニューやアンテの内容）
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const game = SLOTS[id];
  return game ? json(game.META) : json({ error: "そのスロットは見つかりません。" }, 404);
}
