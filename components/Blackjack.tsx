"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Card } from "@/lib/card";
import { type Coin, fmt } from "@/lib/coins";
import PlayingCard from "./PlayingCard";
import { sfx, sfxResult } from "@/lib/sound";
import Shell from "./Shell";
import { type GameProps, type Msg, tone } from "./types";

type View = { status: "idle" | "playing" | "done"; player?: Card[]; dealer?: (Card | null)[]; playerValue?: number; dealerValue?: number;
  canDouble?: boolean; coin?: Coin; stake?: string; payout?: string; resultLabel?: string; wallets?: any };

export default function Blackjack({ coin, bet, betField, update }: GameProps) {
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
      sfx("card");
      if (r.status === "done") {
        sfxResult(r.stake!, r.payout!);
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
    <Shell betField={betField} msg={msg}
      controls={playing && v.coin ? <div className="who">このゲームのベット：{fmt(v.stake!, v.coin)} {v.coin}</div> : undefined}
      action={playing ? <div className="btn2">
        <button className="go alt" disabled={busy} onClick={() => act({ action: "hit" })}>ヒット</button>
        <button className="go alt" disabled={busy} onClick={() => act({ action: "stand" })}>スタンド</button>
        <button className="go alt" disabled={busy || !v.canDouble} onClick={() => act({ action: "double" })}>ダブル</button>
      </div> : <button className="go" disabled={busy} onClick={() => act({ action: "deal", coin, bet: bet.toString() })}>ディール</button>}
      stage={<div className="stack felt">
        <div className="hand"><h3>ディーラー <span className="num">{v.dealerValue ?? ""}</span></h3><div className="cards">{v.dealer?.map((c, i) => <PlayingCard key={i} card={c} />)}</div></div>
        <div className="hand"><h3>あなた <span className="num">{v.playerValue ?? ""}</span></h3><div className="cards">{v.player?.map((c, i) => <PlayingCard key={i} card={c} />)}</div></div>
        <p className="who" style={{ margin: 0 }}>ブラックジャックは3:2・ディーラーは17で止まる</p>
      </div>}
    />
  );
}
