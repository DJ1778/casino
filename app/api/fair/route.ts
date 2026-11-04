import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { newClientSeed, newServerSeed, sha256 } from "@/lib/fair";
import { ApiError, route } from "@/lib/http";

async function state(userId: string) {
  const s =
    (await prisma.seed.findUnique({ where: { userId } })) ??
    (await prisma.seed.create({ data: { userId, serverSeed: newServerSeed(), clientSeed: newClientSeed() } }));
  return {
    serverSeedHash: sha256(s.serverSeed),
    clientSeed: s.clientSeed,
    nonce: s.nonce,
    previous: s.prevServerSeed
      ? { serverSeed: s.prevServerSeed, serverSeedHash: sha256(s.prevServerSeed), clientSeed: s.prevClientSeed, lastNonce: (s.prevNonce ?? 1) - 1 }
      : null,
  };
}

export const GET = route(async () => state((await requireUser()).id));

// シードを交換：今のサーバーシードを公開し、新しいシードに切り替える
const body = z.object({ clientSeed: z.string().trim().min(1).max(64) });
export const POST = route(async (req) => {
  const u = await requireUser();
  const { clientSeed } = body.parse(await req.json());
  if (await prisma.activeGame.count({ where: { userId: u.id } }))
    throw new ApiError(409, "進行中のゲーム（ブラックジャック・ポーカー・マインズ）を終えてからシードを交換してください。");
  await state(u.id); // 未作成なら作る
  const old = await prisma.seed.findUniqueOrThrow({ where: { userId: u.id } });
  await prisma.seed.update({
    where: { userId: u.id },
    data: { prevServerSeed: old.serverSeed, prevClientSeed: old.clientSeed, prevNonce: old.nonce, serverSeed: newServerSeed(), clientSeed, nonce: 0 },
  });
  return state(u.id);
});
