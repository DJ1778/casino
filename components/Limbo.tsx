"use client";
import { useRef, useState } from "react";
import { api } from "@/lib/api";
import { fmt } from "@/lib/coins";
import { RTP, applyMultiplier } from "@/lib/fair-shared";
import { sfx, sfxResult } from "@/lib/sound";
import { type RoundResult, useAutoBet } from "./useAutoBet";
import Shell, { Field } from "./Shell";
import { type GameProps, type Msg, tone } from "./types";

export default function Limbo({ coin, bet, betField, update }: GameProps) {
  const [targetText, setTargetText] = useState("2.00");
  const [shown, setShown] = useState(1);
  const [state, setState] = useState<"idle" | "run" | "w" | "l">("idle");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>({ text: "結果の倍率が目標以上なら、賭け金×目標倍率が戻ります。" });
  const raf = useRef(0);
  const target = Math.max(1.01, Number(targetText) || 1.01);

  async function go(b: bigint = bet): Promise<RoundResult> {
    setBusy(true);
    sfx("bet");
    try {
      const r = await api("/api/games/limbo", { coin, bet: b.toString(), target });
      setState("run");
      const t0 = performance.now(), dur = 500;
      await new Promise<void>((done) => {
        const step = (t: number) => {
          const k = Math.min(1, (t - t0) / dur);
          setShown(1 + (r.result - 1) * (1 - (1 - k) ** 3));
          if (k < 1) raf.current = requestAnimationFrame(step); else done();
        };
        raf.current = requestAnimationFrame(step);
      });
      setShown(r.result);
      setState(r.win ? "w" : "l");
      const net = BigInt(r.payout) - BigInt(r.stake);
      setMsg({ text: `${r.result.toFixed(2)}×：${r.win ? "勝ち" : "負け"} ${net > 0n ? "+" : ""}${fmt(net, coin)} ${coin}`, tone: tone(r.stake, r.payout) });
      update(r.wallets, true);
      sfxResult(r.stake, r.payout);
      setBusy(false);
      return { stake: BigInt(r.stake), payout: BigInt(r.payout) };
    } catch (e) { setMsg({ text: (e as Error).message, tone: "lose" }); }
    setBusy(false);
    return null;
  }
  const auto = useAutoBet(coin, bet, go, <button className="go" onClick={() => go()} disabled={busy}>ベット</button>);

  return (
    <Shell betField={betField} msg={msg}
      controls={<>
        {auto.tabs}
        <Field label="目標倍率"><div className="betin"><input id="limbo-target" inputMode="decimal" disabled={auto.running} value={targetText}
          onChange={(e) => setTargetText(e.target.value)} onBlur={() => setTargetText(target.toFixed(2))} /><b>×</b></div></Field>
        <Field label="勝率"><div className="readout num">{((RTP / target) * 100).toFixed(4)}%</div></Field>
        <Field label="勝った場合の利益"><div className="readout num">{fmt(applyMultiplier(bet, target) - bet, coin)} {coin}</div></Field>
        {auto.fields}
      </>}
      action={auto.button}
      stage={<div className="limbo"><div className={`big num ${state}`}>{shown.toFixed(2)}×</div><div className="who">目標 {target.toFixed(2)}×</div></div>}
    />
  );
}
