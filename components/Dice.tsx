"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { fmt } from "@/lib/coins";
import { applyMultiplier, diceChance, diceMultiplier } from "@/lib/fair-shared";
import { sfx, sfxResult } from "@/lib/sound";
import { type RoundResult, useAutoBet } from "./useAutoBet";
import Shell, { Field } from "./Shell";
import { type GameProps, type Msg, tone } from "./types";

export default function Dice({ coin, bet, betField, update }: GameProps) {
  const [target, setTarget] = useState(50.5);
  const [over, setOver] = useState(true);
  const [roll, setRoll] = useState<{ v: number; win: boolean } | null>(null);
  const [recent, setRecent] = useState<{ v: number; win: boolean }[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>({ text: "目標値を動かして、勝率と倍率を決めます。" });
  const mult = diceMultiplier(target, over);
  const chance = diceChance(target, over);

  async function go(b: bigint = bet): Promise<RoundResult> {
    setBusy(true);
    sfx("bet");
    try {
      const r = await api("/api/games/dice", { coin, bet: b.toString(), target, over });
      setRoll({ v: r.roll, win: r.win });
      setRecent((x) => [{ v: r.roll, win: r.win }, ...x].slice(0, 8));
      const net = BigInt(r.payout) - BigInt(r.stake);
      setMsg({ text: `${r.roll.toFixed(2)}：${r.win ? "勝ち" : "負け"} ${net > 0n ? "+" : ""}${fmt(net, coin)} ${coin}`, tone: tone(r.stake, r.payout) });
      update(r.wallets, true);
      sfxResult(r.stake, r.payout);
      setBusy(false);
      return { stake: BigInt(r.stake), payout: BigInt(r.payout) };
    } catch (e) { setMsg({ text: (e as Error).message, tone: "lose" }); }
    setBusy(false);
    return null;
  }
  const auto = useAutoBet(coin, bet, go, <button className="go" onClick={() => go()} disabled={busy}>ベット</button>);

  const lose = over ? target : 100 - target;
  return (
    <Shell betField={betField} msg={msg}
      controls={<>
        {auto.tabs}
        <Field label="勝った場合の利益"><div className="readout num">{fmt(applyMultiplier(bet, mult) - bet, coin)} {coin}</div></Field>
        {auto.fields}
      </>}
      action={auto.button}
      stage={<div className="dice">
        <div className="recent">{recent.map((r, i) => <span key={i} className={`pill num ${r.win ? "w" : "l"}`}>{r.v.toFixed(2)}</span>)}</div>
        <div className="track">
          <div className="bar" style={{ background: over
            ? `linear-gradient(90deg,var(--lose) ${lose}%,var(--win) ${lose}%)`
            : `linear-gradient(90deg,var(--win) ${target}%,var(--lose) ${target}%)` }} />
          <input id="dice-target" type="range" min={2} max={98} step={0.01} value={target} aria-label="目標値"
            disabled={auto.running} onChange={(e) => setTarget(Number(e.target.value))} />
          {roll && <div className={`marker num ${roll.win ? "w" : "l"}`} style={{ left: `calc(18px + (100% - 36px) * ${roll.v / 100})` }}>{roll.v.toFixed(2)}</div>}
          <div className="ticks num"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div>
        </div>
        <div className="trio">
          <Field label="倍率"><div className="readout num">{mult.toFixed(4)}×</div></Field>
          <Field label={over ? "この数より上" : "この数より下"}>
            <button className="readout num swap" onClick={() => { setOver(!over); setTarget(Number((100 - target).toFixed(2))); }} title="上／下を切り替え">
              {target.toFixed(2)} ⇄
            </button>
          </Field>
          <Field label="勝率"><div className="readout num">{chance.toFixed(2)}%</div></Field>
        </div>
      </div>}
    />
  );
}
