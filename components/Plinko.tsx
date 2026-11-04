"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { fmt } from "@/lib/coins";
import { PLINKO_TABLE, type PlinkoRisk, type PlinkoRows } from "@/lib/fair-shared";
import { sfx, sfxResult } from "@/lib/sound";
import { type RoundResult, useAutoBet } from "./useAutoBet";
import Shell, { Field } from "./Shell";
import { type GameProps, type Msg, tone } from "./types";

type Ball = { path: number[]; t0: number; bin: number };
const STEP_MS = 120;

export default function Plinko({ coin, bet, betField, update }: GameProps) {
  const [rows, setRows] = useState<PlinkoRows>(12);
  const [risk, setRisk] = useState<PlinkoRisk>("medium");
  const [hot, setHot] = useState<number | null>(null);
  const [msg, setMsg] = useState<Msg>({ text: "ボールは各段で左右どちらかに落ち、着いた枠の倍率で払い戻されます。" });
  const [inFlight, setInFlight] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const balls = useRef<Ball[]>([]);
  const table = PLINKO_TABLE[rows][risk];

  useEffect(() => {
    let raf = 0;
    const c = canvas.current!;
    const ctx = c.getContext("2d")!;
    const css = getComputedStyle(document.documentElement);
    const peg = css.getPropertyValue("--muted").trim() || "#8b9aa8";
    const gold = css.getPropertyValue("--gold").trim() || "#f2b84b";
    const draw = (now: number) => {
      const w = c.clientWidth, h = c.clientHeight, dpr = window.devicePixelRatio || 1;
      if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const s = w / (rows + 2), top = s * 0.6, gap = (h - top - s * 0.4) / rows, cx = w / 2;
      ctx.fillStyle = peg;
      for (let i = 0; i < rows; i++) for (let j = 0; j < i + 3; j++) {
        ctx.beginPath(); ctx.arc(cx + (j - (i + 2) / 2) * s, top + i * gap, Math.max(1.6, s * 0.08), 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = gold;
      balls.current = balls.current.filter((b) => {
        const k = (now - b.t0) / STEP_MS;
        if (k >= rows + 1) { setHot(b.bin); return false; }
        const i = Math.max(0, Math.floor(k)), f = k - i;
        const off = (n: number) => b.path.slice(0, n).reduce((a, d) => a + (d ? 0.5 : -0.5), 0);
        const x0 = cx + off(i) * s, x1 = cx + off(Math.min(i + 1, rows)) * s;
        const y0 = top + (i - 1) * gap, y1 = top + i * gap;
        const x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f - Math.sin(f * Math.PI) * gap * 0.35;
        ctx.beginPath(); ctx.arc(x, Math.min(y, h - 4), Math.max(3, s * 0.18), 0, Math.PI * 2); ctx.fill();
        return true;
      });
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [rows]);

  async function drop(b: bigint = bet, wait = false): Promise<RoundResult> {
    setInFlight((n) => n + 1);
    sfx("bet");
    try {
      const r = await api("/api/games/plinko", { coin, bet: b.toString(), rows, risk });
      balls.current.push({ path: r.path, bin: r.bin, t0: performance.now() });
      const land = new Promise<void>((ok) => setTimeout(() => {
        const net = BigInt(r.payout) - BigInt(r.stake);
        setMsg({ text: `${r.mult}×：${net > 0n ? "+" : ""}${fmt(net, coin)} ${coin}`, tone: tone(r.stake, r.payout) });
        update(r.wallets, true);
        sfxResult(r.stake, r.payout);
        ok();
      }, (rows + 1) * STEP_MS));
      setInFlight((n) => n - 1);
      if (wait) await land;
      return { stake: BigInt(r.stake), payout: BigInt(r.payout) };
    } catch (e) { setMsg({ text: (e as Error).message, tone: "lose" }); }
    setInFlight((n) => n - 1);
    return null;
  }
  const auto = useAutoBet(coin, bet, (b) => drop(b, true), <button className="go" onClick={() => drop()} disabled={inFlight > 3}>ボールを落とす</button>);

  const heat = (m: number) => (m >= 10 ? "h3" : m >= 2 ? "h2" : m >= 1 ? "h1" : "h0");
  return (
    <Shell betField={betField} msg={msg}
      controls={<>
        {auto.tabs}
        <Field label="リスク">
          <select id="plinko-risk" className="sel" disabled={auto.running} value={risk} onChange={(e) => setRisk(e.target.value as PlinkoRisk)}>
            <option value="low">低</option><option value="medium">中</option><option value="high">高</option>
          </select>
        </Field>
        <Field label="段数">
          <select id="plinko-rows" className="sel" disabled={auto.running} value={rows} onChange={(e) => { setRows(Number(e.target.value) as PlinkoRows); setHot(null); }}>
            <option value={8}>8</option><option value={12}>12</option><option value={16}>16</option>
          </select>
        </Field>
        {auto.fields}
      </>}
      action={auto.button}
      stage={<div className="plinko">
        <canvas ref={canvas} aria-label="プリンコの盤面" />
        <div className="bins" style={{ gridTemplateColumns: `repeat(${rows + 1},minmax(0,1fr))`, padding: `0 ${100 / (rows + 2) / 2}%` }}>
          {table.map((m, i) => <span key={i} className={`bin num ${heat(m)} ${hot === i ? "hot" : ""}`}>{m}</span>)}
        </div>
      </div>}
    />
  );
}
