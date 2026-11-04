"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { fmt } from "@/lib/coins";
import { applyMultiplier } from "@/lib/fair-shared";
import { motionOn, pause } from "@/lib/motion";
import { sfx, sfxResult } from "@/lib/sound";
import Shell from "./Shell";
import { type GameProps, type Msg, tone } from "./types";
import { type RoundResult, useAutoBet } from "./useAutoBet";

type Cell = { s: string; m?: number };
type Win = { s: string; cells: number[]; pay: number };
type Step = { grid: Cell[]; wins: Win[] };
type Spin = { steps: Step[]; base: number; bombs: number; mult: number; win: number; scatters: number; scatterPay: number; free: boolean; fsMult: number };
type Res = { spins: Spin[]; total: number; capped: boolean; freeAwarded: number; payout: string; stake: string; wallets: any };

const COLS = 6, ROWS = 5;
const SYM: Record<string, { g: string; cls: string; name: string }> = {
  B: { g: "₿", cls: "s-b", name: "ビットコイン" }, K: { g: "♛", cls: "s-k", name: "王冠" }, E: { g: "Ξ", cls: "s-e", name: "イーサ" },
  T: { g: "★", cls: "s-t", name: "星" }, H: { g: "♥", cls: "s-h", name: "ハート" }, Q: { g: "■", cls: "s-q", name: "角の宝石" },
  R: { g: "▲", cls: "s-r", name: "三角の宝石" }, C: { g: "●", cls: "s-c", name: "丸の宝石" }, D: { g: "◆", cls: "s-d", name: "ひし形の宝石" },
  S: { g: "✺", cls: "s-s", name: "スキャッター" }, X: { g: "✹", cls: "s-x", name: "倍率ボム" },
};
const PAYS: [string, number, number, number][] = [["B", 12, 30, 60], ["K", 3, 8, 20], ["E", 2, 6, 14], ["T", 1.5, 3, 10], ["H", 1, 2, 8], ["Q", 0.8, 1.5, 6], ["R", 0.6, 1.2, 4], ["C", 0.4, 1, 3], ["D", 0.3, 0.8, 2]];
const START: Cell[] = "BKETHQRCDSBKETHQRCDDCRQHTEKBSDC".split("").slice(0, 30).map((s) => ({ s }));

/** 消えたマスの分だけ、残ったマスが何段落ちるか（新しいマスは上から入る） */
function shiftsAfter(removed: Set<number>): number[] {
  const sh = new Array(COLS * ROWS).fill(0);
  for (let c = 0; c < COLS; c++) {
    const keep: number[] = [];
    for (let r = 0; r < ROWS; r++) if (!removed.has(r * COLS + c)) keep.push(r);
    const k = ROWS - keep.length;
    for (let r = 0; r < ROWS; r++) sh[r * COLS + c] = r < k ? k : r - keep[r - k];
  }
  return sh;
}

export default function Slots({ coin, bet, betField, update }: GameProps) {
  const [grid, setGrid] = useState<Cell[]>(START);
  const [shifts, setShifts] = useState<number[]>(new Array(30).fill(0));
  const [gen, setGen] = useState(0);
  const [hl, setHl] = useState<Set<number>>(new Set());
  const [gone, setGone] = useState<Set<number>>(new Set());
  const [won, setWon] = useState(0);
  const [banner, setBanner] = useState<string | null>(null);
  const [fsInfo, setFsInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>({ text: "同じ絵柄が8個以上あれば、場所に関係なく当たり。当たった絵柄は消えて、上から落ちてきます。" });

  const show = (g: Cell[], sh: number[]) => { setGrid(g); setShifts(sh); setHl(new Set()); setGone(new Set()); setGen((x) => x + 1); };

  async function spin(b: bigint = bet): Promise<RoundResult> {
    setBusy(true); setBanner(null); setWon(0); setFsInfo(null);
    sfx("bet");
    try {
      const r = await api<Res>("/api/games/slots", { coin, bet: b.toString() });
      update(r.wallets);
      if (!motionOn()) {
        const last = r.spins[r.spins.length - 1];
        show(last.steps[last.steps.length - 1].grid, new Array(30).fill(0));
        setWon(r.total);
      } else {
        let running = 0, fsLeft = r.freeAwarded;
        for (const sp of r.spins) {
          if (sp.free) {
            if (fsLeft === r.freeAwarded) { setBanner(`フリースピン ${r.freeAwarded}回！`); sfx("bigwin"); await pause(1400); setBanner(null); }
            fsLeft--; setFsInfo(`フリースピン 残り${Math.max(0, fsLeft)}回 ・ 合計倍率 ×${sp.fsMult || 1}`);
          }
          show(sp.steps[0].grid, new Array(30).fill(ROWS));
          await pause(sp.free ? 450 : 600);
          for (let i = 0; i < sp.steps.length - 1; i++) {
            const st = sp.steps[i];
            const cells = new Set(st.wins.flatMap((w) => w.cells));
            setHl(cells); sfx("gem");
            running += st.wins.reduce((a, w) => a + w.pay, 0);
            setWon(Math.round(running * 100) / 100);
            await pause(750);
            setGone(cells); await pause(260);
            show(sp.steps[i + 1].grid, shiftsAfter(cells));
            await pause(480);
          }
          if (sp.scatters >= 4 || (sp.free && sp.scatters >= 3)) {
            const last = sp.steps[sp.steps.length - 1].grid;
            setHl(new Set(last.map((c, i) => (c.s === "S" ? i : -1)).filter((i) => i >= 0))); sfx("cashout"); await pause(800);
          }
          if (sp.base > 0 && sp.mult > 1) {
            const last = sp.steps[sp.steps.length - 1].grid;
            setHl(new Set(last.map((c, i) => (c.s === "X" ? i : -1)).filter((i) => i >= 0)));
            setBanner(`×${sp.mult.toLocaleString()}`); sfx("bigwin"); await pause(1100); setBanner(null);
          }
          running = running - sp.base + sp.win; // 倍率とスキャッター配当を反映した値に置き換え
          setWon(Math.min(100000, Math.round(running * 100) / 100));
          if (running >= 100000) break;
        }
      }
      if (r.capped) { setBanner("MAX WIN 100,000×"); sfx("bigwin"); }
      setFsInfo(null);
      const net = BigInt(r.payout) - BigInt(r.stake);
      setMsg({ text: r.total > 0 ? `${r.capped ? "カンスト！" : ""}${r.total.toLocaleString()}×：${net > 0n ? "+" : ""}${fmt(net, coin)} ${coin}` : `ハズレ：${fmt(net, coin)} ${coin}`, tone: tone(r.stake, r.payout) });
      if (!r.capped) sfxResult(r.stake, r.payout);
      update(r.wallets, true);
      setBusy(false);
      return { stake: BigInt(r.stake), payout: BigInt(r.payout) };
    } catch (e) {
      setMsg({ text: (e as Error).message, tone: "lose" });
      setBusy(false);
      return null;
    }
  }
  const auto = useAutoBet(coin, bet, spin, <button className="go" onClick={() => spin()} disabled={busy}>スピン</button>);

  return (
    <Shell betField={betField} msg={msg}
      controls={<>
        {auto.tabs}{auto.fields}
        <div className="practice">練習用の特別設定：<b>カンスト（100,000倍）確率 1/2</b>。実際のスロットではありえない確率です。スロットは週間ランキングに入りません。</div>
      </>}
      action={auto.button}
      stage={<div className="bonanza">
        <div className="bz-top">
          <span className="who">{fsInfo ?? "スキャッター4個でフリースピン10回"}</span>
          <span className="num bz-win">{won > 0 ? `${won.toLocaleString()}× ・ ${fmt(applyMultiplier(bet, Math.min(won, 100000)), coin)} ${coin}` : ""}</span>
        </div>
        <div className="bz-grid">
          {grid.map((c, i) => {
            const m = SYM[c.s];
            return (
              <div key={`${gen}-${i}`} className={`bz-cell ${m.cls} ${hl.has(i) ? "hit" : ""} ${gone.has(i) ? "gone" : ""}`}
                style={{ ["--sh" as any]: shifts[i], animationDelay: `${(i % COLS) * 35}ms` }} title={m.name}>
                <span>{m.g}</span>{c.s === "X" && <b className="num">×{c.m}</b>}{c.s === "S" && <small>SCATTER</small>}
              </div>
            );
          })}
          {banner && <div className={`bz-banner ${banner.startsWith("MAX") ? "max" : ""}`}>{banner}</div>}
        </div>
        <div className="paytable bz-pay">
          {PAYS.map(([s, a, b2, c]) => <span key={s}><i className={`mini-sym ${SYM[s].cls}`}>{SYM[s].g}</i> <b>{a}/{b2}/{c}×</b></span>)}
          <span>（8〜9／10〜11／12個以上）</span><span><i className="mini-sym s-s">✺</i> 4／5／6個 <b>2/5/50×</b></span><span><i className="mini-sym s-x">✹</i> 倍率ボム ×2〜×10,000</span>
        </div>
      </div>}
    />
  );
}
