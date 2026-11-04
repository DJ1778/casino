import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { route } from "@/lib/http";
import { wallets } from "@/lib/wallet";

export const GET = route(async () => {
  const u = await requireUser();
  const next = u.lastBonusAt ? u.lastBonusAt.getTime() + 864e5 : 0;
  return { name: u.name, wallets: await wallets(prisma, u.id), bonusAvailableAt: next };
});
