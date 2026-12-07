"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { fmt } from "@/lib/coins";
import { motionOn, pause } from "@/lib/motion";
import { playMusic, stopMusic } from "@/lib/music";
import { sfx, sfxResult } from "@/lib/sound";
import Dealer from "./Dealer";
import Shell from "./Shell";
import { beforePayout, type GameProps, type Msg, tone } from "./types";

const SEGS = ["1", "2", "5", "10", "20", "COIN", "HUNT"] as const;
type Seg = (typeof SEGS)[number];
const LABEL: Record<Seg, string> = { "1": "1", "2": "2", "5": "5", "10": "10", "20": "20", COIN: "コイン", HUNT: "ハント" };
const LONG: Record<Seg, string> = { "1": "1", "2": "2", "5": "5", "10": "10", "20": "20", COIN: "コインフリップ", HUNT: "キャッシュハント" };
const COLOR: Record<Seg, string> = { "1": "#f2c14e", "2": "#4fb0ff", "5": "#b07cff", "10": "#3ddc97", "20": "#ff7a59", COIN: "#ff4f8b", HUNT: "#1d1d1d" };
// サーバーと同じ並び
const COUNTS: Record<Seg, number> = { "1": 22, "2": 14, "5": 7, "10": 4, "20": 2, COIN: 3, HUNT: 2 };
const WHEEL: Seg[] = (() => {
  const pool: Seg[] = []; const left = { ...COUNTS };
  const order: Seg[] = ["1", "2", "1", "5", "1", "2", "1", "10", "1", "2", "1", "COIN", "1", "2", "1", "5", "1", "20", "1", "2", "1", "HUNT"];
  while (pool.length < 54) for (const s of order) if (left[s] > 0 && pool.length < 54) { pool.push(s); left[s]--; }
  return pool;
})();
const A = 360 / 54;

type Res = { index: number; seg: Seg; top: { seg: Seg | null; mult: number }; bonus: null | { kind: "COIN"; red: number; blue: number; side: "red" | "blue" } | { kind: "HUNT"; grid: number[]; pick: number }; mult: number; stake: string; payout: string; wallets: any };

export default function WheelShow({ coin, bet, betField, update }: GameProps) {
  const [bets, setBets] = useState<Record<Seg, bigint>>(Object.fromEntries(SEGS.map((s) => [s, 0n])) as Record<Seg, bigint>);
  const [rot, setRot] = useState(0);
  const [busy, setBusy] = useState(false);
  const [top, setTop] = useState<Res["top"] | null>(null);
  const [bonus, setBonus] = useState<Res["bonus"] | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [landed, setLanded] = useState<Seg | null>(null);
  const [line, setLine] = useState("ようこそ！ 止まりそうなマスにチップを置いて、ホイールを回しましょう。");
  const [msg, setMsg] = useState<Msg>({ text: "数字に賭けると「数字×賭け金」の配当。トップスロットの倍率が付けばさらに倍に。" });
  const rotRef = useRef(0);
  const total = SEGS.reduce((a, s) => a + bets[s], 0n);

  useEffect(() => { playMusic("show"); return () => stopMusic(); }, []);

  async function spin() {
    setBusy(true); setBonus(null); setFlipped(false); setRevealed(false); setLanded(null); setTop(null);
    try {
      const r = await api<Res>("/api/games/wheel", { coin, bets: Object.fromEntries(SEGS.filter((s) => bets[s] > 0n).map((s) => [s, bets[s].toString()])) });
      update(beforePayout(r.wallets, coin, r.payout));
      sfx("bet");
      setLine("トップスロット、スタート！"); await pause(500);
      setTop(r.top); sfx(r.top.seg ? "scatter" : "tick");
      setLine(r.top.seg ? `今回は「${LONG[r.top.seg]}」に ×${r.top.mult}！` : "今回はトップスロットの倍率なし！");
      await pause(1200);
      const target = -(r.index * A + A / 2);
      const next = rotRef.current - (rotRef.current % 360) - 360 * 5 + target;
      rotRef.current = next; setRot(next);
      setLine("さあ、どこに止まるか…！");
      await pause(motionOn() ? 5200 : 0);
      setLanded(r.seg); sfx("cashout");
      if (r.bonus?.kind === "COIN") {
        setLine("コインフリップ！ 赤と青、どっちが出る？"); setBonus(r.bonus); await pause(1500);
        setFlipped(true); sfx("scatter"); await pause(1400);
        setLine(`${r.bonus.side === "red" ? "赤" : "青"}！ ×${r.bonus.side === "red" ? r.bonus.red : r.bonus.blue}${r.top.seg === "COIN" ? `（トップスロットで×${r.top.mult}）` : ""}`);
      } else if (r.bonus?.kind === "HUNT") {
        setLine("キャッシュハント！ 12枚の中から1枚選ばれます"); setBonus(r.bonus); await pause(1500);
        setRevealed(true); sfx("bomb"); await pause(1400);
        setLine(`当たりは ×${r.bonus.grid[r.bonus.pick]}！${r.top.seg === "HUNT" ? `（トップスロットで×${r.top.mult}）` : ""}`);
      } else setLine(`「${LONG[r.seg]}」に止まりました！${r.top.seg === r.seg ? ` トップスロットで ×${r.mult}！` : ""}`);
      const net = BigInt(r.payout) - BigInt(r.stake);
      setMsg({ text: `${LONG[r.seg]}：${net > 0n ? "+" : ""}${fmt(net, coin)} ${coin}`, tone: tone(r.stake, r.payout) });
      sfxResult(r.stake, r.payout);
      update(r.wallets, true);
    } catch (e) { setMsg({ text: (e as Error).message, tone: "lose" }); }
    setBusy(false);
  }

  const R = 140;
  return (
    <Shell betField={betField} msg={msg}
      controls={<div className="who">賭け先をタップすると、上の額のチップを1枚置きます。チップは次の回にも残ります。</div>}
      action={<>
        <button className="go" onClick={spin} disabled={busy || total === 0n}>ホイールを回す（{fmt(total, coin)}）</button>
        <button className="go alt" onClick={() => setBets(Object.fromEntries(SEGS.map((s) => [s, 0n])) as Record<Seg, bigint>)} disabled={busy}>チップをクリア</button>
      </>}
      stage={<div className="stack show-stage">
        <Dealer line={line} dealing={busy && !landed} name="ホスト" />
        <div className="topslot">
          <span>トップスロット</span>
          <b>{top ? (top.seg ? `${LONG[top.seg]} ×${top.mult}` : "なし") : "—"}</b>
        </div>
        <div className="wheel-wrap">
          <div className="wheel-pointer" aria-hidden />
          <svg viewBox="-150 -150 300 300" className="wheel" style={{ transform: `rotate(${rot}deg)`, transition: motionOn() ? "transform 5s cubic-bezier(.12,.6,.12,1)" : "none" }} aria-label="ホイール">
            {WHEEL.map((s, i) => {
              const a0 = ((i * A - 90) * Math.PI) / 180, a1 = (((i + 1) * A - 90) * Math.PI) / 180;
              const mid = (i + 0.5) * A;
              return (
                <g key={i}>
                  <path d={`M0 0L${R * Math.cos(a0)} ${R * Math.sin(a0)}A${R} ${R} 0 0 1 ${R * Math.cos(a1)} ${R * Math.sin(a1)}Z`} fill={COLOR[s]} stroke="#fff" strokeWidth="0.8" />
                  <text transform={`rotate(${mid}) translate(0 ${-R + 16}) rotate(90)`} fontSize={s.length > 2 ? 6 : 9} fontWeight="800" fill={s === "HUNT" ? "#ffd700" : "#1a1206"} textAnchor="middle" dominantBaseline="middle">{LABEL[s]}</text>
                </g>
              );
            })}
            <circle r="26" fill="#1b2340" stroke="#ffd700" strokeWidth="4" />
            <text y="4" textAnchor="middle" fontSize="10" fontWeight="900" fill="#ffd700">LUCKY</text>
          </svg>
          {landed && <div className="wheel-land">{LONG[landed]}</div>}
        </div>
        {bonus?.kind === "COIN" && (
          <div className={`coinflip ${flipped ? `show-${bonus.side}` : "spin"}`}>
            <div className="coin-face red">赤 ×{bonus.red}</div><div className="coin-face blue">青 ×{bonus.blue}</div>
          </div>
        )}
        {bonus?.kind === "HUNT" && (
          <div className="hunt">{bonus.grid.map((m, i) => <div key={i} className={`hunt-card ${revealed ? "open" : ""} ${revealed && i === bonus.pick ? "pick" : ""}`}>{revealed ? `×${m}` : "?"}</div>)}</div>
        )}
        <div className="wheel-bets">
          {SEGS.map((s) => (
            <button key={s} className={`wbet ${landed === s ? "won" : ""}`} style={{ ["--c" as string]: COLOR[s] }} disabled={busy} onClick={() => { sfx("bet"); setBets((b) => ({ ...b, [s]: b[s] + bet })); }}>
              <strong>{LONG[s]}</strong><small>{COUNTS[s]}マス</small><span className="num">{bets[s] ? fmt(bets[s], coin) : "—"}</span>
            </button>
          ))}
        </div>
      </div>}
    />
  );
}
