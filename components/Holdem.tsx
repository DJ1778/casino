"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Card } from "@/lib/card";
import { type Coin, fmt } from "@/lib/coins";
import { pause } from "@/lib/motion";
import { sfxResult } from "@/lib/sound";
import Dealer from "./Dealer";
import PlayingCard from "./PlayingCard";
import Shell from "./Shell";
import { type GameProps, type Msg, tone } from "./types";
import { useDealSeq } from "./useDealSeq";

type V = { status: "idle" | "playing" | "done"; player?: Card[]; dealer?: (Card | null)[]; board?: Card[]; ante?: string; coin?: Coin;
  stake?: string; payout?: string; result?: string; playerHand?: string; dealerHand?: string; dealerQualified?: boolean; folded?: boolean;
  playerBest?: Card[]; dealerBest?: Card[]; wallets?: any };
const same = (a: Card, b: Card) => a.r === b.r && a.s === b.s;
const PAYS: [string, string][] = [["ロイヤルフラッシュ", "100"], ["ストレートフラッシュ", "20"], ["フォーカード", "10"], ["フルハウス", "3"], ["フラッシュ", "2"], ["ストレート以下", "1"]];

export default function Holdem({ coin, bet, betField, update }: GameProps) {
  const [v, setV] = useState<V>({ status: "idle" });
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [line, setLine] = useState("アンティを決めて「ディール」をどうぞ。私と1対1の勝負です。");
  const [msg, setMsg] = useState<Msg>({ text: "フロップを見て、コール（アンティの2倍）で勝負するか、フォールドで降りるかを選びます。" });
  const seq = useDealSeq(400);

  useEffect(() => {
    api<V>("/api/games/holdem").then((r) => {
      if (r.status === "playing") { setV(r); seq.setShown({ p: 2, d: 2, b: 3 }); setLine(`前回の続きです。今は${r.playerHand}。コールしますか？`); }
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function deal() {
    setBusy(true);
    try {
      const r = await api<V>("/api/games/holdem", { action: "deal", coin, bet: bet.toString() });
      setOpen(false); setV(r); update(r.wallets);
      setLine("カードをお配りします。"); setMsg({ text: "" });
      await seq.play({ p: 0, d: 0, b: 0 }, ["p", "d", "p", "d"]);
      setLine("フロップです。");
      await seq.play({ p: 2, d: 2, b: 0 }, ["b", "b", "b"]);
      setLine(`今は${r.playerHand}です。コールしますか？ フォールドしますか？`);
    } catch (e) { setMsg({ text: (e as Error).message, tone: "lose" }); }
    setBusy(false);
  }

  async function finish(action: "call" | "fold") {
    setBusy(true);
    try {
      const r = await api<V>("/api/games/holdem", { action });
      setV({ ...r, dealer: [null, null] });
      if (action === "call") {
        setLine("ターンとリバーです。");
        await seq.play({ p: 2, d: 2, b: 3 }, ["b", "b"]);
        await pause(400);
      } else seq.setShown({ p: 2, d: 2, b: 5 });
      setLine("ディーラーのカードを開けます。");
      await pause(350);
      setV(r); setOpen(true);
      await pause(650);
      const c = r.coin!;
      const net = BigInt(r.payout!) - BigInt(r.stake!);
      setLine(r.folded ? `フォールドですね。私は${r.dealerHand}でした。`
        : !r.dealerQualified ? `私は${r.dealerHand}で勝負不成立です。アンティをお支払いします。`
        : r.result === "勝ち" ? `${r.playerHand}でお客様の勝ちです！` : r.result === "引き分け" ? "引き分けです。" : `${r.dealerHand}で私の勝ちです。`);
      setMsg({ text: `${r.result}：${net > 0n ? "+" : ""}${fmt(net, c)} ${c}`, tone: tone(r.stake!, r.payout!) });
      sfxResult(r.stake!, r.payout!);
      update(r.wallets, true);
    } catch (e) { setMsg({ text: (e as Error).message, tone: "lose" }); }
    setBusy(false);
  }

  const playing = v.status === "playing";
  const P = (v.player ?? []).slice(0, seq.shown.p ?? 0);
  const D = (v.dealer ?? []).slice(0, seq.shown.d ?? 0).map((c) => (open ? c : null));
  const Bd = (v.board ?? []).slice(0, seq.shown.b ?? 0);
  const best = v.status === "done" && !v.folded ? v.playerBest ?? [] : [];
  return (
    <Shell betField={<>{betField}<div className="who">↑ アンティの額。コールするとその2倍を追加で賭けます。</div></>} msg={msg}
      controls={<div className="paytable left">{PAYS.map(([k, m]) => <span key={k}>{k} <b>{m}:1</b></span>)}<span>ディーラーは4のワンペア以上で勝負成立</span></div>}
      action={playing ? <div className="btn2">
        <button className="go" disabled={busy || seq.dealing} onClick={() => finish("call")}>コール（{fmt(BigInt(v.ante!) * 2n, v.coin!)}）</button>
        <button className="go alt" disabled={busy || seq.dealing} onClick={() => finish("fold")}>フォールド</button>
      </div> : <button className="go" disabled={busy} onClick={deal}>ディール</button>}
      stage={<div className="stack felt table-live">
        <Dealer line={line} dealing={seq.dealing} />
        <div className="hand"><h3>ディーラー {open && v.dealerHand ? `・${v.dealerHand}` : ""}</h3>
          <div className="cards">{D.map((c, i) => <PlayingCard key={`d${i}-${c ? "u" : "n"}`} card={c} anim={c ? "flip" : "deal"} />)}</div></div>
        <div className="hand board"><h3>ボード</h3>
          <div className="cards">{Bd.map((c, i) => <PlayingCard key={`b${i}`} card={c} hl={best.some((x) => same(x, c))} />)}</div></div>
        <div className="hand"><h3>あなた {v.playerHand ? `・${v.playerHand}` : ""}</h3>
          <div className="cards">{P.map((c, i) => <PlayingCard key={`p${i}`} card={c} hl={best.some((x) => same(x, c))} />)}</div></div>
      </div>}
    />
  );
}
