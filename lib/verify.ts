import "server-only";
import { randomBytes } from "node:crypto";
import { BRAND } from "./brand";
import { prisma } from "./db";
import { sha256 } from "./fair";
import { sendMail } from "./mail";

const TTL_MS = 24 * 3600_000;

export function appUrl(req: Request) {
  return (process.env.APP_URL ?? new URL(req.url).origin).replace(/\/$/, "");
}

export async function sendVerification(req: Request, user: { id: string; email: string; name: string }) {
  const token = randomBytes(32).toString("base64url");
  await prisma.emailToken.deleteMany({ where: { userId: user.id } });
  await prisma.emailToken.create({ data: { tokenHash: sha256(token), userId: user.id, expiresAt: new Date(Date.now() + TTL_MS) } });
  const link = `${appUrl(req)}/api/auth/verify?token=${token}`;
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  await sendMail(
    user.email,
    `${BRAND}：メールアドレスの確認`,
    `${user.name} さん\n\n次のリンクを開いて、メールアドレスの確認を完了してください（24時間有効）。\n${link}\n\nこのメールに心当たりがない場合は破棄してください。\n${BRAND} はデモ残高で遊ぶゲームで、入金・出金・換金はできません。`,
    `<p>${esc(user.name)} さん</p><p>次のボタンを押して、メールアドレスの確認を完了してください（24時間有効）。</p>
     <p><a href="${link}" style="display:inline-block;background:#f2b84b;color:#1b1206;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:700">メールアドレスを確認する</a></p>
     <p style="color:#666;font-size:12px">このメールに心当たりがない場合は破棄してください。${BRAND} はデモ残高で遊ぶゲームで、入金・出金・換金はできません。</p>`,
  );
}

/** トークンが有効なら確認済みにして true */
export async function consumeVerification(token: string) {
  const row = await prisma.emailToken.findUnique({ where: { tokenHash: sha256(token) } });
  if (!row || row.expiresAt < new Date()) return false;
  await prisma.$transaction([
    prisma.user.update({ where: { id: row.userId }, data: { emailVerifiedAt: new Date() } }),
    prisma.emailToken.deleteMany({ where: { userId: row.userId } }),
  ]);
  return true;
}
