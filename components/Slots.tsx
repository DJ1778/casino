"use client";
import { useRef, useState } from "react";
import { api } from "@/lib/api";
import { fmt } from "@/lib/coins";
import { sfx, sfxResult } from "@/lib/sound";
import { type RoundResult, useAutoBet } from "./useAutoBet";
import Shell from "./Shell";
import { type GameProps, type Msg, tone } from "./types";

const SYMS = ["₿", "7", "💎", "Ξ", "🔔", "🍒"];
const PAYS: [string, number][] = [["₿", 50], ["7", 25], ["💎", 15], ["Ξ", 10], ["🔔", 6], ["🍒", 4]];

export default function Slots({ coin, bet, betField, update }: GameProps) {
  const [reels, setReels] = useState(["₿", "Ξ", "7"]);
  const [spinning, setSpinning] = useState([false, false, false]);
  const [hit, setHit] = useState(false);
  const [msg, setMsg] = useState<Msg>({ text: "3つ揃えば配当。ペアなら賭け金の1.5倍。" });
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  const busy = spinning.some(Boolean);

  async function spin(b: bigint = bet): Promise<RoundResult> {
    setHit(false);
    setSpinning([true, true, true]);
    setMsg({ text: "回転中…" });
    sfx("bet");
    timer.current = setInterval(() => setReels((r) => r.map(() => SYMS[Math.floor(Math.random() * SYMS.length)])), 70);
    try {
      const r = await api("/api/games/slots", { coin, bet: b.toString() });
      await new Promise((ok) => setTimeout(ok, 500));
      for (let i = 0; i < 3; i++) {
        await new Promise((ok) => setTimeout(ok, 300));
        setSpinning((s) => s.map((v, j) => (j === i ? false : v)));
        sfx("tick");
        setReels((cur) => cur.map((v, j) => (j <= i ? r.reels[j] : v)));
        if (i === 2) clearInterval(timer.current);
      }
      setReels(r.reels);
      setHit(r.reels[0] === r.reels[1] && r.reels[1] === r.reels[2]);
      const net = BigInt(r.payout) - BigInt(r.stake);
      setMsg({ text: `${r.label}：${net > 0n ? "+" : ""}${fmt(net, coin)} ${coin}`, tone: tone(r.stake, r.payout) });
      update(r.wallets, true);
      sfxResult(r.stake, r.payout);
      return { stake: BigInt(r.stake), payout: BigInt(r.payout) };
    } catch (e) {
      clearInterval(timer.current);
      setSpinning([false, false, false]);
      setMsg({ text: (e as Error).message, tone: "lose" });
      return null;
    }
  }
  const auto = useAutoBet(coin, bet, spin, <button className="go" onClick={() => spin()} disabled={busy}>スピン</button>);

  return (
    <Shell betField={betField} msg={msg}
      controls={<>{auto.tabs}{auto.fields}</>}
      action={auto.button}
      stage={<div className="stack">
        <div className="reels">
          {reels.map((s, i) => <div key={i} className={`reel ${spinning[i] ? "spin" : ""} ${hit ? "hit" : ""}`}>{s}</div>)}
        </div>
        <div className="paytable">
          {PAYS.map(([s, m]) => <span key={s}>{s}{s}{s} <b>×{m}</b></span>)}
          <span>ペア <b>×1.5</b></span>
        </div>
      </div>}
    />
  );
}
