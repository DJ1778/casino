import "server-only";
import { BRAND } from "./brand";

/**
 * メール送信。RESEND_API_KEY があれば Resend の API で送り、
 * なければ（ローカル開発）内容をサーバーのログに出すだけにする。
 */
export async function sendMail(to: string, subject: string, text: string, html: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log(`\n[mail] to=${to}\n[mail] subject=${subject}\n${text}\n`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM ?? `${BRAND} <onboarding@resend.dev>`, to, subject, text, html }),
  });
  if (!res.ok) throw new Error(`mail send failed: ${res.status} ${await res.text()}`);
}
