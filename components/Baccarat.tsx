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
import { useDealSeq } from "./useDealSeq";

type Spot = "player" | "banker" | "tie" | "ppair" | "bpair";
const SPOTS: { k: Spot; label: string; pay: string; cls: string }[] = [
  { k: "player", label: "プレイヤー", pay: "1:1", cls: "p" },
  { k: "tie", label: "タイ", pay: "8:1", cls: "t" },
  { k: "banker", label: "バンカー", pay: "0.95:1", cls: "b" },
  { k: "ppair", label: "Pペア", pay: "11:1", cls: "p" },
  { k: "bpair", label: "Bペア", pay: "11:1", cls: "b" },
];
const pt = (cs: Card[]) => cs.reduce((a, c) => a + (c.r >= 10 ? 0 : c.r), 0) % 10;

export default function Baccarat({ coin, bet, betField, update }: GameProps) {
  const [bets, setBets] = useState<Record<Spot, bigint>>({ player: 0n, banker: 0n, tie: 0n, ppair: 0n, bpair: 0n });
  const [hands, setHands] = useState<{ player: Card[]; banker: Card[]; winner: Spot | null; pp?: boolean; bp?: boolean }>({ player: [], banker: [], winner: null });
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState("ベット先にチップを置いて「ディール」をどうぞ。");
  const [msg, setMsg] = useState<Msg>({ text: "タイのとき、プレイヤー／バンカーへのベットは返却されます。" });
  const seq = useDealSeq(480);
  const total = bets.player + bets.banker + bets.tie + bets.ppair + bets.bpair;

  async function deal() {
    setBusy(true);
    try {
      const r = await api("/api/games/baccarat", {
        coin, bets: Object.fromEntries(Object.entries(bets).map(([k, v]) => [k, v.toString()])),
      });
      update(beforePayout(r.wallets, coin, r.payout));
      setHands({ player: r.player, banker: r.banker, winner: null });
      setLine("ベットを締め切ります。カードをお配りします。");
      setMsg({ text: "" });
      await seq.play({ p: 0, b: 0 }, ["p", "b", "p", "b"]);
      setLine(`プレイヤー ${pt(r.player.slice(0, 2))}、バンカー ${pt(r.banker.slice(0, 2))}。`);
      if (r.player.length > 2 || r.banker.length > 2) {
        await pause(700);
        setLine("3枚目を引きます。");
        await seq.play({ p: 2, b: 2 }, [...(r.player.length > 2 ? ["p"] : []), ...(r.banker.length > 2 ? ["b"] : [])]);
      }
      await pause(300);
      setHands({ player: r.player, banker: r.banker, winner: r.winner, pp: r.ppairWin, bp: r.bpairWin });
      const name = SPOTS.find((s) => s.k === r.winner)!.label;
      setLine(r.winner === "tie" ? `${r.playerTotal} 対 ${r.bankerTotal}、タイです。` : `${r.playerTotal} 対 ${r.bankerTotal}、${name}の勝ちです。`);
      const net = BigInt(r.payout) - BigInt(r.stake);
      setMsg({ text: `${name}の勝ち：${net > 0n ? "+" : ""}${fmt(net, coin)} ${coin}`, tone: tone(r.stake, r.payout) });
      sfxResult(r.stake, r.payout);
      update(r.wallets, true);
    } catch (e) { setMsg({ text: (e as Error).message, tone: "lose" }); }
    setBusy(false);
  }

  const P = hands.player.slice(0, seq.shown.p ?? 0), B = hands.banker.slice(0, seq.shown.b ?? 0);
  return (
    <Shell betField={betField} msg={msg}
      controls={<div className="who">ベット先をタップすると、上の額のチップを1枚置きます。チップは次のゲームにも残ります。</div>}
      action={<>
        <button className="go" onClick={deal} disabled={busy || total === 0n}>ディール（{fmt(total, coin)}）</button>
        <button className="go alt" onClick={() => setBets({ player: 0n, banker: 0n, tie: 0n, ppair: 0n, bpair: 0n })} disabled={busy}>チップをクリア</button>
      </>}
      stage={<div className="stack felt table-live">
        <Dealer line={line} dealing={seq.dealing} />
        <div className="bac">
          <div className="hand"><h3>プレイヤー <span className="num">{P.length ? pt(P) : ""}</span></h3><div className="cards">{P.map((c, i) => <PlayingCard key={`p${i}`} card={c} />)}</div></div>
          <div className="hand"><h3>バンカー <span className="num">{B.length ? pt(B) : ""}</span></h3><div className="cards">{B.map((c, i) => <PlayingCard key={`b${i}`} card={c} />)}</div></div>
        </div>
        <div className="spots five">
          {SPOTS.map((s) => (
            <button key={s.k} className={`spot ${s.cls} ${hands.winner === s.k || (s.k === "ppair" && hands.pp) || (s.k === "bpair" && hands.bp) ? "won" : ""}`} disabled={busy}
              onClick={() => { sfx("bet"); setBets((b) => ({ ...b, [s.k]: b[s.k] + bet })); }}>
              <strong>{s.label}</strong><small>配当 {s.pay}</small>
              <span className="num">{bets[s.k] ? fmt(bets[s.k], coin) : "—"}</span>
            </button>
          ))}
        </div>
      </div>}
    />
  );
}
