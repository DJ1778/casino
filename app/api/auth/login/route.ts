import bcrypt from "bcryptjs";
import { z } from "zod";
import { createSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ApiError, route } from "@/lib/http";
import { MIN, assertUnder, clear, clientIp, record } from "@/lib/ratelimit";

const body = z.object({ email: z.string().trim().toLowerCase().max(320), password: z.string().max(200) });
// 存在しないメールアドレスでも同じくらいの時間がかかるように比較する用のハッシュ
const DUMMY = bcrypt.hashSync("dummy-password-for-timing", 10);

export const POST = route(async (req) => {
  const { email, password } = body.parse(await req.json());
  const emailKey = `login:email:${email}`, ipKey = `login:ip:${clientIp(req)}`;
  const msg = "ログインの失敗が続いたため、一時的にロックしています。15分ほど待ってからもう一度お試しください。";
  await assertUnder(emailKey, 5, 15 * MIN, msg);
  await assertUnder(ipKey, 20, 15 * MIN, msg);
  const user = await prisma.user.findUnique({ where: { email } });
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY);
  if (!user || !ok) {
    await record(emailKey, ipKey);
    throw new ApiError(401, "メールアドレスかパスワードが違います。");
  }
  await clear(emailKey);
  await createSession(user.id);
  return { ok: true, verify: !user.emailVerifiedAt };
});
