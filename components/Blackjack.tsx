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
import { beforePayout, type GameProps, type Msg, tone } from "./types";
import { useDealSeq } from "./useDealSeq";

type View = { status: "idle" | "playing" | "done"; player?: Card[]; dealer?: (Card | null)[]; playerValue?: number; dealerValue?: number;
  canDouble?: boolean; coin?: Coin; stake?: string; payout?: string; result?: string; resultLabel?: string; wallets?: any };

const LINES: Record<string, string> = {
  blackjack: "ブラックジャック！おめでとうございます。", win: "お客様の勝ちです。", push: "引き分けです。賭け金はお返しします。",
  lose: "ディーラーの勝ちです。", bust: "21を超えてしまいました…バーストです。",
};
const val = (cs: (Card | null)[]) => {
  let t = 0, a = 0;
  for (const c of cs) { if (!c) continue; if (c.r === 1) { a++; t += 11; } else t += Math.min(c.r, 10); }
  while (t > 21 && a) { t -= 10; a--; }
  return t;
};

export default function Blackjack({ coin, bet, betField, update }: GameProps) {
  const [v, setV] = useState<View>({ status: "idle" });
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState("いらっしゃいませ。ベットが決まったら「ディール」をどうぞ。");
  const [holeOpen, setHoleOpen] = useState(false);
  const [msg, setMsg] = useState<Msg>({ text: "ブラックジャックは3:2・ディーラーは17で止まります。" });
  const seq = useDealSeq();

  useEffect(() => {
    api<View>("/api/games/blackjack").then((r) => {
      if (r.status === "playing") { setV(r); seq.setShown({ p: r.player!.length, d: r.dealer!.length }); setLine("前回のゲームの続きです。ヒットしますか？"); }
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function act(body: { action: string; coin?: Coin; bet?: string }) {
    setBusy(true);
    try {
      const before = body.action === "deal" ? { p: 0, d: 0 } : { p: seq.shown.p ?? 0, d: seq.shown.d ?? 0 };
      const r = await api<View>("/api/games/blackjack", body);
      if (body.action === "deal") { setHoleOpen(false); setLine("カードをお配りします。"); setMsg({ text: "" }); }
      setV(r);
      if (r.wallets) update(r.status === "done" ? beforePayout(r.wallets, r.coin!, r.payout) : r.wallets);
      const np = r.player!.length - before.p, nd = r.dealer!.length - before.d;
      if (body.action === "deal") await seq.play(before, ["p", "d", "p", "d"]);
      else await seq.play(before, Array(np).fill("p"));
      if (r.status === "done") {
        if (r.result !== "bust" || body.action === "deal") {
          setLine("ディーラーのカードを開けます。");
          await pause(450);
          setHoleOpen(true);
          await pause(500);
          const extra = body.action === "deal" ? 0 : nd;
          await seq.play({ p: r.player!.length, d: r.dealer!.length - extra }, Array(extra).fill("d"));
        } else setHoleOpen(true);
        const c = r.coin!;
        const net = BigInt(r.payout!) - BigInt(r.stake!);
        setLine(LINES[r.result!] ?? "");
        setMsg({ text: `${r.resultLabel}：${net > 0n ? "+" : ""}${fmt(net, c)} ${c}`, tone: tone(r.stake!, r.payout!) });
        sfxResult(r.stake!, r.payout!);
        update(r.wallets, true);
      } else setLine(`${val(r.player!)} です。ヒットしますか？ スタンドしますか？`);
    } catch (e) { setMsg({ text: (e as Error).message, tone: "lose" }); }
    setBusy(false);
  }

  const playing = v.status === "playing";
  const pShown = (v.player ?? []).slice(0, seq.shown.p ?? 0);
  const dShown = (v.dealer ?? []).slice(0, seq.shown.d ?? 0);
  const dVisible = dShown.map((c, i) => (i === 1 && !holeOpen && v.status !== "done" ? null : i === 1 && !holeOpen ? null : c));

  return (
    <Shell betField={betField} msg={msg}
      controls={playing && v.coin ? <div className="who">このゲームのベット：{fmt(v.stake!, v.coin)} {v.coin}</div> : undefined}
      action={playing ? <div className="btn2">
        <button className="go alt" disabled={busy || seq.dealing} onClick={() => act({ action: "hit" })}>ヒット</button>
        <button className="go alt" disabled={busy || seq.dealing} onClick={() => act({ action: "stand" })}>スタンド</button>
        <button className="go alt" disabled={busy || seq.dealing || !v.canDouble} onClick={() => act({ action: "double" })}>ダブル</button>
      </div> : <button className="go" disabled={busy} onClick={() => act({ action: "deal", coin, bet: bet.toString() })}>ディール</button>}
      stage={<div className="stack felt table-live">
        <Dealer line={line} dealing={seq.dealing} />
        <div className="hand"><h3>ディーラー <span className="num">{dShown.length ? val(dVisible) || "" : ""}</span></h3>
          <div className="cards">{dVisible.map((c, i) => <PlayingCard key={`d${i}-${c ? "u" : "n"}`} card={c} anim={i === 1 && c ? "flip" : "deal"} />)}</div></div>
        <div className="hand"><h3>あなた <span className="num">{pShown.length ? val(pShown) : ""}</span></h3>
          <div className="cards">{pShown.map((c, i) => <PlayingCard key={`p${i}`} card={c} />)}</div></div>
      </div>}
    />
  );
}
