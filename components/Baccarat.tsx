"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import type { Card } from "@/lib/card";
import { fmt } from "@/lib/coins";
import PlayingCard from "./PlayingCard";
import { sfx, sfxResult } from "@/lib/sound";
import Shell from "./Shell";
import { type GameProps, type Msg, tone } from "./types";

type Spot = "player" | "banker" | "tie";
const SPOTS: { k: Spot; label: string; pay: string; cls: string }[] = [
  { k: "player", label: "プレイヤー", pay: "1:1", cls: "p" },
  { k: "tie", label: "タイ", pay: "8:1", cls: "t" },
  { k: "banker", label: "バンカー", pay: "0.95:1", cls: "b" },
];

export default function Baccarat({ coin, bet, betField, update }: GameProps) {
  const [bets, setBets] = useState<Record<Spot, bigint>>({ player: 0n, banker: 0n, tie: 0n });
  const [hands, setHands] = useState<{ player: Card[]; banker: Card[]; pt: number; bt: number; winner: Spot } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>({ text: "ベット先をタップしてチップを置き、「ディール」。" });
  const total = bets.player + bets.banker + bets.tie;

  async function deal() {
    setBusy(true);
    try {
      const r = await api("/api/games/baccarat", {
        coin,
        bets: { player: bets.player.toString(), banker: bets.banker.toString(), tie: bets.tie.toString() },
      });
      setHands({ player: r.player, banker: r.banker, pt: r.playerTotal, bt: r.bankerTotal, winner: r.winner });
      const name = SPOTS.find((s) => s.k === r.winner)!.label;
      const net = BigInt(r.payout) - BigInt(r.stake);
      setMsg({ text: `${name}の勝ち（${r.playerTotal} 対 ${r.bankerTotal}）：${net > 0n ? "+" : ""}${fmt(net, coin)} ${coin}`, tone: tone(r.stake, r.payout) });
      update(r.wallets, true);
      sfx("card");
      setTimeout(() => sfxResult(r.stake, r.payout), 250);
    } catch (e) {
      setMsg({ text: (e as Error).message, tone: "lose" });
    }
    setBusy(false);
  }

  return (
    <Shell betField={betField} msg={msg}
      controls={<div className="who">ベット先をタップすると、上の額のチップを1枚置きます。タイのときプレイヤー／バンカーへのベットは返却されます。</div>}
      action={<>
        <button className="go" onClick={deal} disabled={busy || total === 0n}>ディール（{fmt(total, coin)}）</button>
        <button className="go alt" onClick={() => setBets({ player: 0n, banker: 0n, tie: 0n })} disabled={busy}>チップをクリア</button>
      </>}
      stage={<div className="stack felt">
        <div className="bac">
          <div className="hand"><h3>プレイヤー <span className="num">{hands?.pt ?? ""}</span></h3><div className="cards">{hands?.player.map((c, i) => <PlayingCard key={i} card={c} />)}</div></div>
          <div className="hand"><h3>バンカー <span className="num">{hands?.bt ?? ""}</span></h3><div className="cards">{hands?.banker.map((c, i) => <PlayingCard key={i} card={c} />)}</div></div>
        </div>
        <div className="spots">
          {SPOTS.map((s) => (
            <button key={s.k} className={`spot ${s.cls} ${hands?.winner === s.k ? "won" : ""}`} disabled={busy}
              onClick={() => setBets((b) => ({ ...b, [s.k]: b[s.k] + bet }))}>
              <strong>{s.label}</strong><small>配当 {s.pay}</small>
              <span className="num">{bets[s.k] ? fmt(bets[s.k], coin) : "—"}</span>
            </button>
          ))}
        </div>
      </div>}
    />
  );
}
