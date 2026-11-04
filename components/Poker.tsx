"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Card } from "@/lib/card";
import { type Coin, fmt } from "@/lib/coins";
import PlayingCard from "./PlayingCard";
import { sfx, sfxResult } from "@/lib/sound";
import Shell from "./Shell";
import { type GameProps, type Msg, tone } from "./types";

const PAYTABLE: [string, string, number][] = [
  ["royal", "ロイヤルフラッシュ", 800], ["sflush", "ストレートフラッシュ", 50], ["quads", "フォーカード", 25], ["full", "フルハウス", 9],
  ["flush", "フラッシュ", 6], ["straight", "ストレート", 4], ["trips", "スリーカード", 3], ["twopair", "ツーペア", 2], ["jacks", "J以上のワンペア", 1],
];

export default function Poker({ coin, bet, betField, update }: GameProps) {
  const [hand, setHand] = useState<Card[] | null>(null);
  const [holds, setHolds] = useState([false, false, false, false, false]);
  const [phase, setPhase] = useState<"idle" | "holding" | "done">("idle");
  const [rank, setRank] = useState<string | null>(null);
  const [handCoin, setHandCoin] = useState<Coin>(coin);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>({ text: "ジャックス・オア・ベター。5枚配られたら残すカードを選んで「ドロー」。" });

  useEffect(() => {
    api("/api/games/poker").then((r) => {
      if (r.status === "holding") { setHand(r.hand); setPhase("holding"); setHandCoin(r.coin); setMsg({ text: `前回の手札の続きです（現在：${r.current}）。` }); }
    }).catch(() => {});
  }, []);

  async function deal() {
    setBusy(true);
    try {
      const r = await api("/api/games/poker", { action: "deal", coin, bet: bet.toString() });
      setHand(r.hand); setHolds([false, false, false, false, false]); setPhase("holding"); setRank(null); setHandCoin(r.coin);
      setMsg({ text: `現在の役：${r.current}。残すカードをタップしてください。` });
      sfx("card");
      update(r.wallets);
    } catch (e) { setMsg({ text: (e as Error).message, tone: "lose" }); }
    setBusy(false);
  }
  async function drawCards() {
    setBusy(true);
    try {
      const r = await api("/api/games/poker", { action: "draw", holds });
      setHand(r.hand); setPhase("done"); setRank(r.rank);
      const net = BigInt(r.payout) - BigInt(r.stake);
      setMsg({ text: `${r.label}${r.mult ? ` ×${r.mult}` : ""}：${net > 0n ? "+" : ""}${fmt(net, r.coin)} ${r.coin}`, tone: tone(r.stake, r.payout) });
      update(r.wallets, true);
      sfxResult(r.stake, r.payout);
    } catch (e) { setMsg({ text: (e as Error).message, tone: "lose" }); }
    setBusy(false);
  }

  return (
    <Shell betField={betField} msg={msg}
      controls={phase === "holding" && handCoin !== coin ? <div className="who">この手札は {handCoin} で賭けています。</div> : undefined}
      action={phase === "holding"
        ? <button className="go" onClick={drawCards} disabled={busy}>ドロー</button>
        : <button className="go" onClick={deal} disabled={busy}>ディール</button>}
      stage={<div className="stack felt">
        <div className="pk">
          {(hand ?? Array(5).fill(null)).map((c: Card | null, i: number) => (
            <button key={i} className={holds[i] && phase === "holding" ? "held" : ""} disabled={phase !== "holding" || busy}
              onClick={() => setHolds((h) => h.map((x, j) => (j === i ? !x : x)))} aria-pressed={holds[i]}>
              <PlayingCard key={c ? `${c.r}${c.s}` : "n"} card={c} delay={c ? i * 110 : 0} />
              <span className="holdtag">{phase === "holding" && holds[i] ? "HOLD" : ""}</span>
            </button>
          ))}
        </div>
        <div className="paytable">
          {PAYTABLE.map(([k, l, m]) => <span key={k} className={rank === k ? "on" : ""}>{l} <b>×{m}</b></span>)}
        </div>
      </div>}
    />
  );
}
