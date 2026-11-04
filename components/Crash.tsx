"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { type Coin, fmt } from "@/lib/coins";
import { CRASH_RATE, applyMultiplier, crashMultiplierAt } from "@/lib/fair-shared";
import { sfx } from "@/lib/sound";
import Shell, { Field } from "./Shell";
import { type GameProps, type Msg, tone } from "./types";

type Round = { id: number; seedHash: string; phase: "betting" | "running" | "crashed"; startAt: number; crashPoint: number | null; serverSeed: string | null; endAt: number | null };
type Bet = { name: string; coin: Coin; stake: string; cashedAt: number | null; payout: string | null; mine: boolean; autoCashout: number | null };
type State = { now: number; round: Round; bets: Bet[]; history: { id: number; crashPoint: number }[] };

export default function Crash({ coin, bet, betField, update }: GameProps) {
  const [st, setSt] = useState<State | null>(null);
  const [autoText, setAutoText] = useState("2.00");
  const [useAuto, setUseAuto] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>({ text: "ラウンド開始前にベットし、クラッシュする前に「降りる」を押すと、その倍率で払い戻されます。" });
  const [mult, setMult] = useState(1);
  const offset = useRef(0);
  const stRef = useRef<State | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const lastRound = useRef<{ id: number; phase: string } | null>(null);

  async function poll() {
    try {
      const t0 = Date.now();
      const s = await api<State>("/api/crash");
      offset.current = s.now - (t0 + Date.now()) / 2;
      const prev = lastRound.current;
      if (prev && prev.id === s.round.id && prev.phase !== "crashed" && s.round.phase === "crashed") {
        sfx("boom");
        const mine = s.bets.find((b) => b.mine);
        if (mine) {
          update(null, true);
          if (mine.cashedAt === null) setMsg({ text: `${s.round.crashPoint!.toFixed(2)}× でクラッシュ：-${fmt(mine.stake, mine.coin)} ${mine.coin}`, tone: "lose" });
          else if (mine.autoCashout !== null && mine.cashedAt === mine.autoCashout) {
            const net = BigInt(mine.payout!) - BigInt(mine.stake);
            setMsg({ text: `自動で ${mine.cashedAt.toFixed(2)}× で降りました：+${fmt(net, mine.coin)} ${mine.coin}`, tone: "win" });
            api("/api/me").then((r) => update(r.wallets, true)).catch(() => {});
          }
        }
      }
      lastRound.current = { id: s.round.id, phase: s.round.phase };
      stRef.current = s;
      setSt(s);
    } catch {}
  }

  useEffect(() => {
    void poll();
    const t = setInterval(poll, 900);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 描画ループ
  useEffect(() => {
    let raf = 0;
    const css = getComputedStyle(document.documentElement);
    const col = (n: string, d: string) => css.getPropertyValue(n).trim() || d;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const s = stRef.current, c = canvas.current;
      if (!s || !c) return;
      const now = Date.now() + offset.current;
      const r = s.round;
      const elapsed = r.phase === "crashed" ? r.endAt! - r.startAt : Math.max(0, now - r.startAt);
      const m = r.phase === "crashed" ? r.crashPoint! : now < r.startAt ? 1 : crashMultiplierAt(elapsed);
      setMult((old) => (old === m ? old : m));
      const w = c.clientWidth, h = c.clientHeight, dpr = window.devicePixelRatio || 1;
      if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      const g = c.getContext("2d")!;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      const pad = 34, tMax = Math.max(8000, elapsed * 1.15), mMax = Math.max(2, m * 1.2);
      const X = (t: number) => pad + (t / tMax) * (w - pad - 12);
      const Y = (v: number) => h - pad - ((v - 1) / (mMax - 1)) * (h - pad - 14);
      g.strokeStyle = col("--line", "#24303c"); g.fillStyle = col("--muted", "#8b9aa8"); g.font = "11px ui-monospace, monospace"; g.lineWidth = 1;
      const step = mMax > 20 ? 10 : mMax > 6 ? 2 : mMax > 3 ? 1 : 0.5;
      for (let v = 1; v <= mMax; v += step) { g.beginPath(); g.moveTo(pad, Y(v)); g.lineTo(w - 8, Y(v)); g.stroke(); g.fillText(`${v.toFixed(v % 1 ? 1 : 0)}×`, 2, Y(v) + 4); }
      if (now < r.startAt && r.phase === "betting") return;
      const lineCol = r.phase === "crashed" ? col("--lose", "#ff6b6b") : col("--gold", "#f2b84b");
      g.beginPath(); g.moveTo(X(0), Y(1));
      for (let t = 0; t <= elapsed; t += Math.max(16, elapsed / 120)) g.lineTo(X(t), Y(Math.exp(CRASH_RATE * t)));
      g.lineTo(X(elapsed), Y(m));
      g.strokeStyle = lineCol; g.lineWidth = 3; g.stroke();
      g.lineTo(X(elapsed), Y(1)); g.closePath(); g.globalAlpha = 0.12; g.fillStyle = lineCol; g.fill(); g.globalAlpha = 1;
      g.beginPath(); g.arc(X(elapsed), Y(m), 5, 0, Math.PI * 2); g.fillStyle = lineCol; g.fill();
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  const r = st?.round;
  const mine = st?.bets.find((b) => b.mine);
  const now = Date.now() + offset.current;
  const countdown = r && r.phase === "betting" ? Math.max(0, (r.startAt - now) / 1000) : 0;
  const autoVal = Math.max(1.01, Number(autoText) || 1.01);

  async function placeBet() {
    setBusy(true);
    try {
      const res = await api("/api/crash/bet", { coin, bet: bet.toString(), autoCashout: useAuto ? autoVal : null });
      sfx("bet"); update(res.wallets); setMsg({ text: "ベットしました。ラウンドが始まったら「降りる」で利益を確定できます。" }); void poll();
    } catch (e) { setMsg({ text: (e as Error).message, tone: "lose" }); }
    setBusy(false);
  }
  async function cashout() {
    setBusy(true);
    try {
      const res = await api("/api/crash/cashout", {});
      sfx("cashout");
      const net = BigInt(res.payout) - BigInt(res.stake);
      setMsg({ text: `${res.cashedAt.toFixed(2)}× で降りました：+${fmt(net, res.coin)} ${res.coin}`, tone: tone(res.stake, res.payout) });
      update(res.wallets, true); void poll();
    } catch (e) { setMsg({ text: (e as Error).message, tone: "lose" }); }
    setBusy(false);
  }

  let action: React.ReactNode;
  if (r?.phase === "running" && mine && mine.cashedAt === null)
    action = <button className="go" onClick={cashout} disabled={busy}>降りる（{fmt(applyMultiplier(BigInt(mine.stake), mult), mine.coin)} {mine.coin}）</button>;
  else if (r?.phase === "betting" && !mine)
    action = <button className="go" onClick={placeBet} disabled={busy}>ベット（残り {countdown.toFixed(1)} 秒）</button>;
  else action = <button className="go alt" disabled>{mine && r?.phase === "betting" ? "ベット済み・開始待ち" : "次のラウンドを待っています"}</button>;

  return (
    <Shell betField={betField} msg={msg}
      controls={<>
        <Field label="自動で降りる倍率" hint={<label className="chk"><input id="crash-auto-on" type="checkbox" checked={useAuto} onChange={(e) => setUseAuto(e.target.checked)} /> 使う</label>}>
          <div className="betin"><input id="crash-auto" inputMode="decimal" disabled={!useAuto} value={autoText} onChange={(e) => setAutoText(e.target.value)} onBlur={() => setAutoText(autoVal.toFixed(2))} /><b>×</b></div>
        </Field>
        <div className="players">
          <div className="flabel"><span>このラウンドの参加者</span><span>{st?.bets.length ?? 0}人</span></div>
          {st?.bets.length ? st.bets.map((b, i) => (
            <div key={i} className={`prow ${b.cashedAt !== null ? "p" : r?.phase === "crashed" ? "n" : ""}`}>
              <span>{b.name}{b.mine ? "（あなた）" : ""}</span>
              <span className="num">{b.cashedAt !== null ? `${b.cashedAt.toFixed(2)}×` : "—"}</span>
              <span className="num">{fmt(b.stake, b.coin)} {b.coin}</span>
            </div>
          )) : <div className="who">まだ誰もベットしていません。</div>}
        </div>
      </>}
      action={action}
      stage={<div className="crash">
        <div className="recent">{st?.history.map((h) => <span key={h.id} className={`pill num ${h.crashPoint >= 2 ? "w" : "l"}`}>{h.crashPoint.toFixed(2)}×</span>)}</div>
        <div className="crashbox">
          <canvas ref={canvas} aria-label="倍率のグラフ" />
          <div className={`crashnum num ${r?.phase === "crashed" ? "l" : ""}`}>
            {r?.phase === "betting" ? <><small>次のラウンドまで</small>{countdown.toFixed(1)}秒</> : <>{mult.toFixed(2)}×{r?.phase === "crashed" && <small>クラッシュ</small>}</>}
          </div>
        </div>
        <div className="who">ラウンド #{r?.id ?? "…"} ・ サーバーシードのハッシュ <code className="inline">{r?.seedHash.slice(0, 16) ?? ""}…</code>
          {r?.serverSeed && <> ・ 公開されたシード <code className="inline">{r.serverSeed.slice(0, 16)}…</code></>}</div>
      </div>}
    />
  );
}
