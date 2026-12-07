"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { type Coin, fmt } from "@/lib/coins";
import { applyMultiplier } from "@/lib/fair-shared";
import { pause } from "@/lib/motion";
import { playMusic, stopMusic } from "@/lib/music";
import { sfx } from "@/lib/sound";
import Shell, { Field } from "./Shell";
import { beforePayout, type GameProps, type Msg, tone } from "./types";

type Kick = { zone: number; keeper: number[]; goal: boolean };
type V = { status: "idle" | "playing" | "done"; level?: "easy" | "normal" | "hard"; kicks?: Kick[]; goals?: number; stake?: string; coin?: Coin; mult?: number; next?: number | null; missed?: boolean; payout?: string; wallets?: any };
const ZONE_XY = [[22, 30], [78, 30], [50, 55], [22, 76], [78, 76]];
const ZONE_NAME = ["左上", "右上", "真ん中", "左下", "右下"];
const LEVEL_NAME = { easy: "やさしい（キーパーが1エリアを守る）", normal: "ふつう（2エリア）", hard: "むずかしい（3エリア）" };
const RTP = 0.97;
const multAfter = (lv: keyof typeof LEVEL_NAME, g: number) => (g ? Math.floor((RTP / ((5 - { easy: 1, normal: 2, hard: 3 }[lv]) / 5) ** g) * 100) / 100 : 1);

export default function Penalty({ coin, bet, betField, update }: GameProps) {
  const [level, setLevel] = useState<keyof typeof LEVEL_NAME>("normal");
  const [v, setV] = useState<V>({ status: "idle" });
  const [anim, setAnim] = useState<{ zone: number; keeper: number[]; goal: boolean; fly: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>({ text: "蹴る場所を選んでシュート。決めるたびに倍率が上がり、いつでも受け取れます（最大5本）。" });

  useEffect(() => {
    playMusic("stadium");
    api<V>("/api/games/penalty").then((r) => { if (r.status === "playing") { setV(r); setMsg({ text: "前回の続きです。" }); } }).catch(() => {});
    return () => stopMusic();
  }, []);

  async function call(body: object) {
    setBusy(true);
    try {
      const r = await api<V>("/api/games/penalty", body);
      if ("zone" in body) {
        const k = r.kicks![r.kicks!.length - 1];
        setAnim({ zone: k.zone, keeper: [], goal: k.goal, fly: false });
        await new Promise((ok) => setTimeout(ok, 40));
        setAnim({ zone: k.zone, keeper: k.keeper, goal: k.goal, fly: true }); sfx("bet");
        await pause(700);
        sfx(k.goal ? "cashout" : "boom");
      }
      if (r.status === "done") {
        update(beforePayout(r.wallets, r.coin!, r.payout));
        const net = BigInt(r.payout!) - BigInt(r.stake!);
        setMsg({ text: r.missed ? `セーブされました：${fmt(net, r.coin!)} ${r.coin}` : `${r.goals}本成功 ${r.mult}×：+${fmt(net, r.coin!)} ${r.coin}`, tone: tone(r.stake!, r.payout!) });
        update(r.wallets, true);
      } else {
        if (r.wallets) update(r.wallets);
        setMsg({ text: r.goals ? `ゴール！ 現在 ${r.mult}× ・ 次を決めると ${r.next}×` : `${LEVEL_NAME[r.level!].split("（")[0]}でスタート。蹴る場所をタップ！` });
      }
      setV(r);
      if ("level" in body) setAnim(null);
    } catch (e) { setMsg({ text: (e as Error).message, tone: "lose" }); }
    setBusy(false);
  }

  const playing = v.status === "playing";
  const lv = (v.level ?? level) as keyof typeof LEVEL_NAME;
  const goals = v.goals ?? 0;
  // セーブされたときはボールの方向へ、決まったときは守っていた別のエリアへ飛ぶ
  const kz = anim?.keeper.length ? (anim.keeper.includes(anim.zone) ? anim.zone : anim.keeper[0]) : 2;
  return (
    <Shell betField={betField} msg={msg}
      controls={<>
        <Field label="難易度">
          <select id="pk-level" className="sel" value={lv} disabled={playing} onChange={(e) => setLevel(e.target.value as keyof typeof LEVEL_NAME)}>
            {Object.entries(LEVEL_NAME).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
          </select>
        </Field>
        <div className="pk-ladder">{[1, 2, 3, 4, 5].map((g) => <span key={g} className={`num ${g <= goals && playing ? "done" : ""} ${g === goals + 1 && playing ? "now" : ""}`}>{g}本目 {multAfter(lv, g)}×</span>)}</div>
        {playing && goals > 0 && <Field label={`受け取り額（${v.mult}×）`}><div className="readout num">{fmt(applyMultiplier(BigInt(v.stake!), v.mult!), v.coin!)} {v.coin}</div></Field>}
      </>}
      action={playing
        ? <button className="go" onClick={() => call({ action: "cashout" })} disabled={busy || goals === 0}>受け取る</button>
        : <button className="go" onClick={() => call({ action: "start", coin, bet: bet.toString(), level })} disabled={busy}>キックオフ</button>}
      stage={<div className="pkc">
        <svg viewBox="0 0 300 200" className="pk-svg" aria-label="ゴール">
          <rect x="0" y="0" width="300" height="200" fill="url(#pk-grass)" />
          <defs>
            <linearGradient id="pk-grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1f6b3a" /><stop offset="1" stopColor="#2f8f4e" /></linearGradient>
            <pattern id="pk-net" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 0L8 8M8 0L0 8" stroke="rgba(255,255,255,.35)" strokeWidth=".6" /></pattern>
          </defs>
          <rect x="40" y="20" width="220" height="120" fill="url(#pk-net)" stroke="#fff" strokeWidth="5" />
          <ellipse cx="150" cy="180" rx="4" ry="2" fill="#fff" />
          {anim && anim.keeper.map((z) => <rect key={z} x={40 + (ZONE_XY[z][0] / 100) * 220 - 32} y={20 + (ZONE_XY[z][1] / 100) * 120 - 18} width="64" height="36" rx="8" fill="rgba(255,80,80,.35)" stroke="#ff6b6b" />)}
          <g className="keeper" style={{ transform: anim?.keeper.length ? `translate(${((ZONE_XY[kz][0] - 50) / 100) * 220}px, ${((ZONE_XY[kz][1] - 60) / 100) * 120}px)` : "none" }}>
            <circle cx="150" cy="92" r="8" fill="#f1c7a5" />
            <rect x="138" y="100" width="24" height="30" rx="6" fill="#ffcf3d" />
            <path d="M138 106l-14-10M162 106l14-10" stroke="#ffcf3d" strokeWidth="6" strokeLinecap="round" />
          </g>
          {anim && <circle className="pk-ball" r="7" fill="#fff" stroke="#222" strokeWidth="1.5"
            style={{ transform: anim.fly ? `translate(${40 + (ZONE_XY[anim.zone][0] / 100) * 220}px, ${20 + (ZONE_XY[anim.zone][1] / 100) * 120}px)` : "translate(150px, 180px)" }} />}
          {playing && !busy && ZONE_XY.map(([x, y], z) => (
            <g key={z} className="pk-zone" onClick={() => call({ action: "kick", zone: z })} role="button" aria-label={`${ZONE_NAME[z]}に蹴る`}>
              <circle cx={40 + (x / 100) * 220} cy={20 + (y / 100) * 120} r="18" fill="rgba(255,226,122,.25)" stroke="#ffe27a" strokeWidth="2" strokeDasharray="4 3" />
              <text x={40 + (x / 100) * 220} y={20 + (y / 100) * 120 + 4} textAnchor="middle" fontSize="9" fontWeight="800" fill="#fff">{ZONE_NAME[z]}</text>
            </g>
          ))}
          {anim?.fly && <text x="150" y="168" textAnchor="middle" fontSize="22" fontWeight="900" fill={anim.goal ? "#ffe27a" : "#ff6b6b"} stroke="#000" strokeWidth=".8">{anim.keeper.length ? (anim.goal ? "GOAL!" : "SAVED!") : ""}</text>}
        </svg>
        <div className="pk-dots">{[0, 1, 2, 3, 4].map((i) => { const k = v.kicks?.[i]; return <span key={i} className={k ? (k.goal ? "g" : "m") : ""}>{k ? (k.goal ? "●" : "✕") : "○"}</span>; })}</div>
      </div>}
    />
  );
}
