"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { Brand, DemoBadge } from "./Brand";

export default function VerifyPending({ email, failed }: { email: string; failed: boolean }) {
  const [note, setNote] = useState(failed ? "確認リンクが無効か、期限が切れています。新しいメールを送ってください。" : "");
  const [busy, setBusy] = useState(false);
  async function resend() {
    setBusy(true);
    try { await api("/api/auth/resend", {}); setNote("確認メールを送りました。届くまで数分かかることがあります。"); }
    catch (e) { setNote((e as Error).message); }
    setBusy(false);
  }
  async function logout() { await api("/api/auth/logout", {}); window.location.href = "/login"; }
  return (
    <main className="auth">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}><Brand /><DemoBadge /></div>
      <div className="authcard">
        <h1 style={{ margin: 0, fontFamily: "var(--display)", fontSize: 22 }}>メールを確認してください</h1>
        <p style={{ margin: 0 }}><b>{email}</b> に確認用のリンクを送りました。リンクを開くと遊べるようになります。</p>
        <p className="who" style={{ margin: 0 }}>メールが見つからないときは、迷惑メールフォルダも確認してください。</p>
        {note && <p className={failed && !busy ? "err" : "who"} style={{ margin: 0 }} role="status">{note}</p>}
        <button className="go" onClick={resend} disabled={busy}>確認メールを再送する</button>
        <button className="link" onClick={logout}>別のアカウントでログイン</button>
      </div>
    </main>
  );
}
