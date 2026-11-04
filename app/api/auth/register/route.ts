import bcrypt from "bcryptjs";
import { z } from "zod";
import { createSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ApiError, route } from "@/lib/http";
import { MIN, assertUnder, clientIp, record } from "@/lib/ratelimit";
import { sendVerification } from "@/lib/verify";
import { startingWallets } from "@/lib/wallet";

const body = z.object({
  email: z.string().trim().toLowerCase().email(),
  name: z.string().trim().min(1).max(20),
  password: z.string().min(8).max(200),
});

export const POST = route(async (req) => {
  const { email, name, password } = body.parse(await req.json());
  const ipKey = `register:ip:${clientIp(req)}`;
  await assertUnder(ipKey, 5, 60 * MIN, "このネットワークからの登録が多すぎます。1時間ほど待ってからお試しください。");
  if (await prisma.user.findUnique({ where: { email } })) throw new ApiError(409, "このメールアドレスはすでに登録されています。");
  await record(ipKey);
  // REQUIRE_EMAIL_VERIFICATION=false のときはメール確認を省略（メール送信の準備ができるまでの暫定用）
  const skip = process.env.REQUIRE_EMAIL_VERIFICATION === "false";
  const user = await prisma.user.create({
    data: { email, name, passwordHash: await bcrypt.hash(password, 10), wallets: { create: startingWallets() }, emailVerifiedAt: skip ? new Date() : null },
  });
  if (!skip) {
    await sendVerification(req, user);
    await record(`verifymail:${user.id}`);
  }
  await createSession(user.id);
  return { ok: true, verify: !skip };
});
