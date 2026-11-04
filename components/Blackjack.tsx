"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Card } from "@/lib/card";
import { type Coin, fmt } from "@/lib/coins";
import PlayingCard from "./PlayingCard";
import { type GameProps, type Msg, tone } from "./types";

type View = { status: "idle" | "playing" | "done"; player?: Card[]; dealer?: (Card | null)[]; playerValue?: number; dealerValue?: number;
  canDouble?: boolean; coin?: Coin; stake?: string; payout?: string; resultLabel?: string; wallets?: any };

export default function Blackjack({ coin, bet, update }: GameProps) {
  const [v, setV] = useState<View>({ status: "idle" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>({ text: "ベット額を決めて「ディール」。ブラックジャックは3:2、ディーラーは17で止まります。" });

  useEffect(() => {
    api<View>("/api/games/blackjack").then((r) => { if (r.status === "playing") { setV(r); setMsg({ text: "前回のゲームの続きです。" }); } }).catch(() => {});
  }, []);

  async function act(body: object) {
    setBusy(true);
    try {
      const r = await api<View>("/api/games/blackjack", body);
      setV(r);
      if (r.status === "done") {
        const c = r.coin!;
        const net = BigInt(r.payout!) - BigInt(r.stake!);
        setMsg({ text: `${r.resultLabel}：${net > 0n ? "+" : ""}${fmt(net, c)} ${c}`, tone: tone(r.stake!, r.payout!) });
      } else setMsg({ text: "ヒットかスタンドを選んでください。" });
      update(r.wallets, r.status === "done");
    } catch (e) {
      setMsg({ text: (e as Error).message, tone: "lose" });
    }
    setBusy(false);
  }
  const playing = v.status === "playing";

  return (
    <div className="stack">
      <div className="hand"><h3>ディーラー <span className="num">{v.dealerValue ?? ""}</span></h3><div className="cards">{v.dealer?.map((c, i) => <PlayingCard key={i} card={c} />)}</div></div>
      <div className="hand"><h3>あなた <span className="num">{v.playerValue ?? ""}</span>{playing && v.coin && <> ・ ベット {fmt(v.stake!, v.coin)} {v.coin}</>}</h3><div className="cards">{v.player?.map((c, i) => <PlayingCard key={i} card={c} />)}</div></div>
      <div className={`msg ${msg.tone ?? ""}`} aria-live="polite">{msg.text}</div>
      <div className="actions">
        <button className="go" disabled={busy || playing} onClick={() => act({ action: "deal", coin, bet: bet.toString() })}>ディール</button>
        <button className="go alt" disabled={busy || !playing} onClick={() => act({ action: "hit" })}>ヒット</button>
        <button className="go alt" disabled={busy || !playing} onClick={() => act({ action: "stand" })}>スタンド</button>
        <button className="go alt" disabled={busy || !playing || !v.canDouble} onClick={() => act({ action: "double" })}>ダブル</button>
      </div>
    </div>
  );
}
