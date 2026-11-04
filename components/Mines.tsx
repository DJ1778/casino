"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { type Coin, fmt } from "@/lib/coins";
import { applyMultiplier } from "@/lib/fair-shared";
import { sfx } from "@/lib/sound";
import Shell, { Field } from "./Shell";
import { type GameProps, type Msg, tone } from "./types";

type V = { status: "idle" | "playing" | "done"; mines?: number; picks?: number[]; positions?: number[]; hitMine?: number | null;
  multiplier?: number; next?: number | null; stake?: string; coin?: Coin; payout?: string; wallets?: any };

export default function Mines({ coin, bet, betField, update }: GameProps) {
  const [mines, setMines] = useState(3);
  const [v, setV] = useState<V>({ status: "idle" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>({ text: "地雷の数を決めて開始。宝石を開けるほど倍率が上がります。" });

  useEffect(() => { api<V>("/api/games/mines").then((r) => { if (r.status === "playing") { setV(r); setMsg({ text: "前回のゲームの続きです。" }); } }).catch(() => {}); }, []);

  async function call(body: object) {
    setBusy(true);
    try {
      const r = await api<V>("/api/games/mines", body);
      setV(r);
      sfx(r.status === "done" ? (r.hitMine != null ? "boom" : "cashout") : (body as any).action === "start" ? "bet" : "gem");
      if (r.status === "done") {
        const net = BigInt(r.payout!) - BigInt(r.stake!);
        setMsg({ text: r.hitMine != null ? `地雷を踏みました：${fmt(net, r.coin!)} ${r.coin}` : `${r.multiplier}× で受け取り：+${fmt(net, r.coin!)} ${r.coin}`, tone: tone(r.stake!, r.payout!) });
        update(r.wallets, true);
      } else {
        setMsg({ text: `現在 ${r.multiplier?.toFixed(2)}×${r.next ? ` ・ 次の宝石で ${r.next.toFixed(2)}×` : ""}` });
        if (r.wallets) update(r.wallets);
      }
    } catch (e) { setMsg({ text: (e as Error).message, tone: "lose" }); }
    setBusy(false);
  }

  const playing = v.status === "playing";
  const picks = v.picks ?? [];
  return (
    <Shell betField={betField} msg={msg}
      controls={<>
        <Field label="地雷の数">
          <select id="mines-count" className="sel" value={playing ? v.mines : mines} disabled={playing} onChange={(e) => setMines(Number(e.target.value))}>
            {Array.from({ length: 24 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </Field>
        {playing && <Field label={`受け取り額（${v.multiplier?.toFixed(2)}×）`}><div className="readout num">{fmt(applyMultiplier(BigInt(v.stake!), v.multiplier!), v.coin!)} {v.coin}</div></Field>}
      </>}
      action={playing
        ? <button className="go" onClick={() => call({ action: "cashout" })} disabled={busy || picks.length === 0}>受け取る</button>
        : <button className="go" onClick={() => call({ action: "start", coin, bet: bet.toString(), mines })} disabled={busy}>ベット</button>}
      stage={<div className="grid25">
        {Array.from({ length: 25 }, (_, i) => {
          const open = picks.includes(i);
          const isMine = v.status === "done" && v.positions?.includes(i);
          const cls = open ? "gem" : isMine ? (v.hitMine === i ? "boom" : "mine") : v.status === "done" ? "gem dim" : "";
          return (
            <button key={i} className={`tile ${cls}`} disabled={!playing || open || busy} onClick={() => call({ action: "reveal", tile: i })}
              aria-label={`マス ${i + 1}`}>
              {open || (v.status === "done" && !isMine) ? "◆" : isMine ? "✸" : ""}
            </button>
          );
        })}
      </div>}
    />
  );
}
