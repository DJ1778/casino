"use client";
import { useRef, useState } from "react";
import { type Coin, fmt, parseUnits } from "@/lib/coins";
import { Field } from "./Shell";

export type RoundResult = { stake: bigint; payout: bigint } | null;

/**
 * 手動／自動の切り替えと自動ベットのループ。
 * run(bet) は1回ベットして結果を返す（エラー時は null を返すとループが止まる）。
 */
export function useAutoBet(coin: Coin, baseBet: bigint, run: (bet: bigint) => Promise<RoundResult>, manualButton: React.ReactNode) {
  const [mode, setMode] = useState<"manual" | "auto">("manual");
  const [count, setCount] = useState("10");
  const [onWin, setOnWin] = useState({ inc: false, pct: "100" });
  const [onLoss, setOnLoss] = useState({ inc: false, pct: "100" });
  const [stopProfit, setStopProfit] = useState("");
  const [stopLoss, setStopLoss] = useState("");
  const [running, setRunning] = useState(false);
  const [left, setLeft] = useState<number | null>(null);
  const [profit, setProfit] = useState(0n);
  const stopRef = useRef(false);

  async function start() {
    stopRef.current = false;
    setRunning(true);
    setProfit(0n);
    const n = Math.max(0, Math.floor(Number(count) || 0));
    const sp = stopProfit ? parseUnits(stopProfit, coin) : null;
    const sl = stopLoss ? parseUnits(stopLoss, coin) : null;
    let bet = baseBet, total = 0n;
    for (let i = 0; n === 0 || i < n; i++) {
      if (stopRef.current) break;
      setLeft(n === 0 ? null : n - i);
      const r = await run(bet);
      if (!r) break;
      total += r.payout - r.stake;
      setProfit(total);
      if ((sp && total >= sp) || (sl && -total >= sl)) break;
      const won = r.payout > r.stake;
      const rule = won ? onWin : onLoss;
      bet = rule.inc ? (bet * BigInt(100 + Math.max(0, Math.floor(Number(rule.pct) || 0)))) / 100n : baseBet;
      await new Promise((ok) => setTimeout(ok, 350));
    }
    setRunning(false);
    setLeft(null);
  }

  const tabs = (
    <div className="seg" role="tablist">
      <button role="tab" aria-selected={mode === "manual"} disabled={running} onClick={() => setMode("manual")}>手動</button>
      <button role="tab" aria-selected={mode === "auto"} disabled={running} onClick={() => setMode("auto")}>自動</button>
    </div>
  );

  const rule = (label: string, v: { inc: boolean; pct: string }, set: (x: { inc: boolean; pct: string }) => void, id: string) => (
    <Field label={label}>
      <div className="rule">
        <button className={!v.inc ? "on" : ""} disabled={running} onClick={() => set({ ...v, inc: false })}>リセット</button>
        <button className={v.inc ? "on" : ""} disabled={running} onClick={() => set({ ...v, inc: true })}>増やす</button>
        <div className="betin"><input id={id} inputMode="numeric" disabled={!v.inc || running} value={v.pct} onChange={(e) => set({ ...v, pct: e.target.value })} /><b>%</b></div>
      </div>
    </Field>
  );

  const fields = mode === "auto" && (
    <>
      <Field label="回数（0で無制限）"><div className="betin"><input id="auto-count" inputMode="numeric" disabled={running} value={count} onChange={(e) => setCount(e.target.value)} /><b>{left !== null ? `残り${left}` : "回"}</b></div></Field>
      {rule("勝ったとき", onWin, setOnWin, "auto-win")}
      {rule("負けたとき", onLoss, setOnLoss, "auto-loss")}
      <div className="trio two">
        <Field label="利益で停止"><div className="betin"><input id="auto-sp" inputMode="decimal" placeholder="—" disabled={running} value={stopProfit} onChange={(e) => setStopProfit(e.target.value)} /></div></Field>
        <Field label="損失で停止"><div className="betin"><input id="auto-sl" inputMode="decimal" placeholder="—" disabled={running} value={stopLoss} onChange={(e) => setStopLoss(e.target.value)} /></div></Field>
      </div>
      {(running || profit !== 0n) && <div className={`who num ${profit > 0n ? "p" : profit < 0n ? "n" : ""}`}>自動ベットの損益 {profit > 0n ? "+" : ""}{fmt(profit, coin)} {coin}</div>}
    </>
  );

  const button = mode === "manual" ? manualButton : running
    ? <button className="go alt" onClick={() => { stopRef.current = true; }}>自動ベットを止める</button>
    : <button className="go" onClick={start}>自動ベットを開始</button>;

  return { tabs, fields, button, running };
}
