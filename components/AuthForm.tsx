"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { Brand, DemoBadge } from "./Brand";

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const reg = mode === "register";

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setErr("");
    try {
      await api(`/api/auth/${mode}`, Object.fromEntries(f));
      router.replace("/");
      router.refresh();
    } catch (x) {
      setErr((x as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <div className="top" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <Brand />
        <DemoBadge />
      </div>
      <form onSubmit={onSubmit}>
        <h1 style={{ margin: 0, fontFamily: "var(--display)", fontSize: 22 }}>{reg ? "アカウントを作成" : "ログイン"}</h1>
        {reg && (
          <label>
            表示名（ランキングに出ます）
            <input id="name" name="name" required maxLength={20} autoComplete="nickname" />
          </label>
        )}
        <label>
          メールアドレス
          <input id="email" name="email" type="email" required autoComplete="email" />
        </label>
        <label>
          パスワード{reg && "（8文字以上）"}
          <input id="password" name="password" type="password" required minLength={reg ? 8 : 1} autoComplete={reg ? "new-password" : "current-password"} />
        </label>
        <div className="err" role="alert">{err}</div>
        <button className="go" disabled={busy}>{reg ? "登録してデモ残高を受け取る" : "ログイン"}</button>
        <p className="who" style={{ margin: 0 }}>
          {reg ? <>アカウントをお持ちの方は <Link href="/login">ログイン</Link></> : <>はじめての方は <Link href="/register">アカウントを作成</Link></>}
        </p>
      </form>
      <p className="foot">登録後、確認メールのリンクを開くと遊べるようになります。登録すると 0.05 BTC・1.5 ETH・5,000 USDT のデモ残高が付与されます。入金・出金・換金はできません。</p>
    </main>
  );
}
