import { requireUser } from "@/lib/auth";
import { ApiError, route } from "@/lib/http";
import { MIN, assertUnder, record } from "@/lib/ratelimit";
import { sendVerification } from "@/lib/verify";

export const POST = route(async (req) => {
  const u = await requireUser({ allowUnverified: true });
  if (u.emailVerifiedAt) throw new ApiError(400, "このメールアドレスは確認済みです。");
  const key = `verifymail:${u.id}`;
  await assertUnder(key, 1, MIN, "確認メールは1分に1回まで送れます。少し待ってからお試しください。");
  await assertUnder(key, 5, 60 * MIN, "確認メールの送信が多すぎます。1時間ほど待ってからお試しください。");
  await record(key);
  await sendVerification(req, u);
  return { ok: true };
});
