"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import type { Card } from "@/lib/card";
import { fmt } from "@/lib/coins";
import { pause } from "@/lib/motion";
import { sfx, sfxResult } from "@/lib/sound";
import Dealer from "./Dealer";
import PlayingCard from "./PlayingCard";
import Shell from "./Shell";
import { beforePayout, type GameProps, type Msg, tone } from "./types";

type Spot = "dragon" | "tie" | "tiger" | "suited";
const SPOTS: { k: Spot; label: string; pay: string; cls: string }[] = [
  { k: "dragon", label: "ドラゴン", pay: "1:1", cls: "b" }, { k: "tie", label: "タイ", pay: "11:1", cls: "t" },
  { k: "tiger", label: "タイガー", pay: "1:1", cls: "p" }, { k: "suited", label: "スーテッドタイ", pay: "50:1", cls: "t" },
];
const RANK = ["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

export default function DragonTiger({ coin, bet, betField, update }: GameProps) {
  const [bets, setBets] = useState<Record<Spot, bigint>>({ dragon: 0n, tie: 0n, tiger: 0n, suited: 0n });
  const [cards, setCards] = useState<{ d: Card | null; t: Card | null; winner: string | null }>({ d: null, t: null, winner: null });
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState("ドラゴンとタイガーに1枚ずつ。大きいほうが勝ちです（Aが一番小さく、Kが一番大きい）。");
  const [msg, setMsg] = useState<Msg>({ text: "タイのとき、ドラゴン／タイガーへのベットは半額が戻ります。" });
  const total = bets.dragon + bets.tie + bets.tiger + bets.suited;

  async function deal() {
    setBusy(true); setCards({ d: null, t: null, winner: null });
    try {
      const r = await api("/api/games/dragontiger", { coin, bets: Object.fromEntries(Object.entries(bets).map(([k, v]) => [k, v.toString()])) });
      update(beforePayout(r.wallets, coin, r.payout));
      setLine("カードをお配りします。"); await pause(400);
      setCards({ d: r.dragon, t: null, winner: null }); sfx("card"); setLine(`ドラゴンは ${RANK[r.dragon.r]}。`); await pause(900);
      setCards({ d: r.dragon, t: r.tiger, winner: null }); sfx("card"); await pause(700);
      setCards({ d: r.dragon, t: r.tiger, winner: r.winner });
      const name = r.winner === "dragon" ? "ドラゴン" : r.winner === "tiger" ? "タイガー" : "タイ";
      setLine(`${RANK[r.dragon.r]} 対 ${RANK[r.tiger.r]}、${name}${r.winner === "tie" ? "です" : "の勝ちです"}${r.suited ? "（同じマークのスーテッドタイ！）" : ""}。`);
      const net = BigInt(r.payout) - BigInt(r.stake);
      setMsg({ text: `${name}：${net > 0n ? "+" : ""}${fmt(net, coin)} ${coin}`, tone: tone(r.stake, r.payout) });
      sfxResult(r.stake, r.payout);
      update(r.wallets, true);
    } catch (e) { setMsg({ text: (e as Error).message, tone: "lose" }); }
    setBusy(false);
  }

  return (
    <Shell betField={betField} msg={msg}
      controls={<div className="who">賭け先をタップすると、上の額のチップを1枚置きます。</div>}
      action={<>
        <button className="go" onClick={deal} disabled={busy || total === 0n}>ディール（{fmt(total, coin)}）</button>
        <button className="go alt" onClick={() => setBets({ dragon: 0n, tie: 0n, tiger: 0n, suited: 0n })} disabled={busy}>チップをクリア</button>
      </>}
      stage={<div className="stack felt table-live">
        <Dealer line={line} dealing={busy && !cards.winner} />
        <div className="dt">
          <div className={`dt-side dragon ${cards.winner === "dragon" ? "won" : ""}`}><h3>ドラゴン</h3>{cards.d ? <PlayingCard card={cards.d} /> : <div className="card-slot" />}</div>
          <div className="dt-vs">VS</div>
          <div className={`dt-side tiger ${cards.winner === "tiger" ? "won" : ""}`}><h3>タイガー</h3>{cards.t ? <PlayingCard card={cards.t} /> : <div className="card-slot" />}</div>
        </div>
        <div className="spots four">
          {SPOTS.map((s) => (
            <button key={s.k} className={`spot ${s.cls} ${cards.winner === s.k || (s.k === "tie" && cards.winner === "tie") ? "won" : ""}`} disabled={busy}
              onClick={() => { sfx("bet"); setBets((b) => ({ ...b, [s.k]: b[s.k] + bet })); }}>
              <strong>{s.label}</strong><small>配当 {s.pay}</small><span className="num">{bets[s.k] ? fmt(bets[s.k], coin) : "—"}</span>
            </button>
          ))}
        </div>
      </div>}
    />
  );
}
