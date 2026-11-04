"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { COINS, type Coin, fmt } from "@/lib/coins";
import { applyMultiplier } from "@/lib/fair-shared";
import { motionOn, pause } from "@/lib/motion";
import { musicOn, playMusic, setMusicOn, stopMusic } from "@/lib/music";
import { sfx, sfxResult } from "@/lib/sound";
import Symbol, { FLAG_NAMES, Globe } from "./Flag";
import { beforePayout, type Wallets } from "./types";

type Cell = { s: string; m?: number };
type Win = { s: string; cells: number[]; pay: number };
type Step = { grid: Cell[]; wins: Win[] };
type Spin = { steps: Step[]; base: number; bombs: number; mult: number; win: number; scatters: number; scatterPay: number; free: boolean; fsMult: number };
type Res = { spins: Spin[]; total: number; capped: boolean; freeAwarded: number; buy: string | null; payout: string; stake: string; wallets: Wallets };
type Modal = null | { kind: "buy" } | { kind: "fsIntro"; n: number; sup: boolean } | { kind: "fsEnd"; x: number } | { kind: "max" } | { kind: "auto" } | { kind: "info" };

const COLS = 6, ROWS = 5;
const PAYS: [string, number, number, number][] = [["B", 12, 30, 60], ["K", 3, 8, 20], ["E", 2, 6, 14], ["T", 1.5, 3, 10], ["H", 1, 2, 8], ["Q", 0.8, 1.5, 6], ["R", 0.6, 1.2, 4], ["C", 0.4, 1, 3], ["D", 0.3, 0.8, 2]];
const START: Cell[] = "BKETHQRCDSBKETHQRCDDCRQHTEKBQD".split("").map((s) => ({ s })); // 6×5=30マス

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

type Props = { coin: Coin; bet: bigint; setBet: (u: bigint) => void; wallets: Wallets | null; update: (w: Wallets | null, settled?: boolean) => void; onClose: () => void };

export default function WorldBonanza({ coin, bet, setBet, wallets, update, onClose }: Props) {
  const [grid, setGrid] = useState<Cell[]>(START);
  const [shifts, setShifts] = useState<number[]>(new Array(30).fill(ROWS));
  const [gen, setGen] = useState(0);
  const [hl, setHl] = useState<Set<number>>(new Set());
  const [gone, setGone] = useState<Set<number>>(new Set());
  const [won, setWon] = useState(0);
  const [banner, setBanner] = useState<string | null>(null);
  const [fs, setFs] = useState<{ left: number; mult: number; sup: boolean } | null>(null);
  const [modal, setModal] = useState<Modal>(null);
  const [ante, setAnte] = useState(false);
  const [busy, setBusy] = useState(false);
  const [autoLeft, setAutoLeft] = useState<number | null>(null);
  const [music, setMusic] = useState(true);
  const [note, setNote] = useState<{ text: string; tone?: string } | null>(null);
  const resume = useRef<(() => void) | null>(null);
  const autoStop = useRef(false);

  useEffect(() => {
    setMusic(musicOn());
    playMusic("base");
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) onClose(); };
    window.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { stopMusic(); window.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const show = (g: Cell[], sh: number[]) => { setGrid(g); setShifts(sh); setHl(new Set()); setGone(new Set()); setGen((x) => x + 1); };
  const waitTap = (auto: boolean) => new Promise<void>((ok) => {
    resume.current = () => { resume.current = null; setModal(null); ok(); };
    if (auto || !motionOn()) setTimeout(() => resume.current?.(), motionOn() ? 2200 : 300);
  });

  async function run(opts: { buy?: "fs" | "super" | null } = {}, auto = false): Promise<boolean> {
    setBusy(true); setBanner(null); setWon(0); setNote(null);
    sfx("bet");
    try {
      const r = await api<Res>("/api/games/slots", { coin, bet: bet.toString(), ante: ante && !opts.buy, buy: opts.buy ?? null });
      update(beforePayout(r.wallets, coin, r.payout)); // 勝ち分は演出が終わってから反映
      const sup = r.buy === "super";
      let running = 0, fsLeft = r.freeAwarded;
      for (const sp of r.spins) {
        if (sp.free && fsLeft === r.freeAwarded) {
          // フリースピン突入演出
          const last = r.spins[0].steps[r.spins[0].steps.length - 1].grid;
          setHl(new Set(last.map((c, i) => (c.s === "S" ? i : -1)).filter((i) => i >= 0)));
          sfx("scatter"); await pause(900);
          setModal({ kind: "fsIntro", n: r.freeAwarded, sup }); sfx("bigwin");
          await waitTap(auto);
          playMusic("free");
        }
        if (sp.free) { fsLeft--; setFs({ left: Math.max(0, fsLeft), mult: sp.fsMult, sup }); }
        if (!motionOn()) {
          show(sp.steps[sp.steps.length - 1].grid, new Array(30).fill(0));
        } else {
          show(sp.steps[0].grid, new Array(30).fill(ROWS)); sfx("drop");
          await pause(sp.free ? 450 : 580);
          for (let i = 0; i < sp.steps.length - 1; i++) {
            const st = sp.steps[i];
            const cells = new Set(st.wins.flatMap((w) => w.cells));
            setHl(cells); sfx("gem");
            running += st.wins.reduce((a, w) => a + w.pay, 0);
            setWon(Math.round(running * 100) / 100);
            await pause(720);
            setGone(cells); await pause(240);
            show(sp.steps[i + 1].grid, shiftsAfter(cells)); sfx("drop");
            await pause(460);
          }
          if (sp.free && sp.scatters >= 3) { setBanner("+5 フリースピン"); sfx("scatter"); await pause(1000); setBanner(null); }
          if (sp.base > 0 && sp.bombs > 0) {
            const last = sp.steps[sp.steps.length - 1].grid;
            setHl(new Set(last.map((c, i) => (c.s === "X" ? i : -1)).filter((i) => i >= 0)));
            sfx("bomb"); setBanner(`×${sp.mult.toLocaleString()}`); await pause(1100); setBanner(null);
          }
        }
        running = running - sp.base + sp.win;
        setWon(Math.min(100000, Math.round(running * 100) / 100));
        if (sp.free) setFs({ left: Math.max(0, fsLeft), mult: sp.fsMult, sup });
        if (running >= 100000) break;
      }
      if (r.capped) {
        setModal({ kind: "max" }); sfx("bigwin");
        await waitTap(auto);
      } else if (r.freeAwarded) {
        setModal({ kind: "fsEnd", x: r.total }); sfxResult(r.stake, r.payout);
        await waitTap(auto);
      } else sfxResult(r.stake, r.payout);
      if (r.freeAwarded) playMusic("base");
      setFs(null);
      const net = BigInt(r.payout) - BigInt(r.stake);
      setNote({ text: r.total > 0 ? `${r.total.toLocaleString()}× 獲得：${net >= 0n ? "+" : ""}${fmt(net, coin)} ${coin}` : "ハズレ", tone: net > 0n ? "win" : net < 0n ? "lose" : "" });
      update(r.wallets, true);
      setBusy(false);
      return true;
    } catch (e) {
      setNote({ text: (e as Error).message, tone: "lose" });
      setBusy(false);
      return false;
    }
  }

  async function startAuto(n: number) {
    setModal(null);
    autoStop.current = false;
    for (let i = 0; n === 0 || i < n; i++) {
      if (autoStop.current) break;
      setAutoLeft(n === 0 ? -1 : n - i);
      if (!(await run({}, true))) break;
      await pause(300);
    }
    setAutoLeft(null);
  }

  const balance = wallets ? BigInt(wallets[coin]) : 0n;
  const stakeNow = ante ? (bet * 5n) / 4n : bet;
  const step = (up: boolean) => { sfx("tick"); setBet(up ? bet * 2n : bet / 2n < COINS[coin].min ? COINS[coin].min : bet / 2n); };

  return (
    <div className={`wb ${fs ? "wb-free" : ""} ${fs?.sup ? "wb-super" : ""}`} role="dialog" aria-label="World Bonanza">
      <header className="wb-top">
        <button className="wb-back" onClick={onClose} disabled={busy}>← ロビー</button>
        <b>World Bonanza</b>
        <div className="wb-tools">
          <button onClick={() => { setMusicOn(!music); setMusic(!music); if (!music) playMusic(fs ? "free" : "base"); }} aria-pressed={music}>{music ? "BGM オン" : "BGM オフ"}</button>
          <button onClick={() => setModal({ kind: "info" })} aria-label="配当表">i 配当表</button>
          <span className="demo-mini">DEMO</span>
        </div>
      </header>

      <div className="wb-body">
        <div className="wb-logo" aria-hidden><span className="wb-globe"><Globe /></span><span>WORLD</span><em>BONANZA</em></div>
        <div className="wb-strip">{fs ? `残りフリースピン ${fs.left}回 ・ 合計倍率 ×${fs.mult || 1}${fs.sup ? "（スーパー）" : ""}` : "同じ国旗が8個以上で当たり ・ 地球儀4個でフリースピン10回"}</div>

        <div className="wb-main">
          <div className="wb-side">
            <button className="wb-buy" onClick={() => setModal({ kind: "buy" })} disabled={busy || ante}>
              <b>機能を購入</b><small>フリースピン {fmt(bet * 100n, coin)}</small>
            </button>
            <button className={`wb-ante ${ante ? "on" : ""}`} onClick={() => { sfx("tick"); setAnte(!ante); }} disabled={busy} aria-pressed={ante}>
              <b>アンテベット {ante ? "ON" : "OFF"}</b><small>ベット×1.25でフリースピン当選率2倍</small>
            </button>
          </div>
          <div className="wb-grid">
            {grid.map((c, i) => (
              <div key={`${gen}-${i}`} className={`wb-cell ${hl.has(i) ? "hit" : ""} ${gone.has(i) ? "gone" : ""}`}
                style={{ ["--sh" as string]: shifts[i], animationDelay: `${(i % COLS) * 40}ms` }}>
                <Symbol s={c.s} m={c.m} />
              </div>
            ))}
            {banner && <div className="wb-banner">{banner}</div>}
          </div>
        </div>

        <div className={`wb-win num ${note?.tone ?? ""}`}>
          {won > 0 ? <>獲得 {won.toLocaleString()}× ・ {fmt(applyMultiplier(bet, Math.min(won, 100000)), coin)} {coin}</> : note?.text ?? " "}
        </div>

        <div className="wb-bar">
          <div className="wb-credit"><small>クレジット</small><b className="num">{fmt(balance, coin)} {coin}</b></div>
          <div className="wb-bet">
            <button onClick={() => step(false)} disabled={busy} aria-label="ベットを下げる">−</button>
            <div><small>ベット{ante ? "（アンテ込み）" : ""}</small><b className="num">{fmt(stakeNow, coin)}</b></div>
            <button onClick={() => step(true)} disabled={busy} aria-label="ベットを上げる">＋</button>
          </div>
          <button className="wb-spin" onClick={() => run()} disabled={busy || autoLeft !== null} aria-label="スピン">
            <svg viewBox="0 0 24 24" aria-hidden><path d="M12 4a8 8 0 1 1-7.4 5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /><path d="M3 4v5h5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          {autoLeft !== null
            ? <button className="wb-auto on" onClick={() => { autoStop.current = true; }}>停止<small>{autoLeft < 0 ? "∞" : `残り${autoLeft}`}</small></button>
            : <button className="wb-auto" onClick={() => setModal({ kind: "auto" })} disabled={busy}>オート</button>}
        </div>
        <p className="wb-note">練習用の特別設定：カンスト（100,000倍）確率 1/2。実際のスロットではありえない確率です ・ デモ残高のみ・換金不可</p>
      </div>

      {modal && (
        <div className="wb-modal" onClick={() => { if (modal.kind === "buy" || modal.kind === "auto" || modal.kind === "info") setModal(null); }}>
          <div className={`wb-card ${modal.kind}`} onClick={(e) => e.stopPropagation()}>
            {modal.kind === "buy" && <>
              <h2>機能を購入</h2>
              <button className="wb-opt" onClick={() => { setModal(null); void run({ buy: "fs" }); }} disabled={balance < bet * 100n}>
                <b>フリースピン 10回</b><span className="num">{fmt(bet * 100n, coin)} {coin}</span><small>ベットの100倍</small>
              </button>
              <button className="wb-opt super" onClick={() => { setModal(null); void run({ buy: "super" }); }} disabled={balance < bet * 500n}>
                <b>スーパーフリースピン 10回</b><span className="num">{fmt(bet * 500n, coin)} {coin}</span><small>ベットの500倍・倍率ボムが出やすく最低×5</small>
              </button>
              <button className="wb-close" onClick={() => setModal(null)}>閉じる</button>
            </>}
            {modal.kind === "info" && <>
              <h2>配当表（ベットに対する倍率）</h2>
              <div className="wb-pays">
                <div className="wb-payh"><span /><span>8〜9個</span><span>10〜11個</span><span>12個〜</span></div>
                {PAYS.map(([s, a, b2, c]) => (
                  <div key={s} className="wb-payrow"><span className="wb-payflag"><Symbol s={s} /><small>{FLAG_NAMES[s]}</small></span><b className="num">{a}×</b><b className="num">{b2}×</b><b className="num">{c}×</b></div>
                ))}
              </div>
              <p className="wb-small">地球儀（スキャッター）：4個 2× ／ 5個 5× ／ 6個 50×。4個でフリースピン10回、フリースピン中に3個で+5回。<br />倍率ボム（×2〜×10,000）はフリースピン中に出現し、当たりのあったスピンで合計倍率に加算されます。最大勝利は100,000倍です。</p>
              <button className="wb-close" onClick={() => setModal(null)}>閉じる</button>
            </>}
            {modal.kind === "auto" && <>
              <h2>オートスピン</h2>
              <div className="wb-autos">{[10, 25, 50, 100, 0].map((n) => <button key={n} onClick={() => void startAuto(n)}>{n === 0 ? "∞" : `${n}回`}</button>)}</div>
              <button className="wb-close" onClick={() => setModal(null)}>閉じる</button>
            </>}
            {modal.kind === "fsIntro" && <>
              <p className="wb-congrats">おめでとうございます！</p>
              <div className="wb-big">{modal.n}</div>
              <p>{modal.sup ? "スーパーフリースピン" : "フリースピン"}獲得</p>
              <button className="wb-go" onClick={() => resume.current?.()}>スタート</button>
            </>}
            {modal.kind === "fsEnd" && <>
              <p className="wb-congrats">フリースピン終了</p>
              <div className="wb-big num">{modal.x.toLocaleString()}×</div>
              <p className="num">{fmt(applyMultiplier(bet, modal.x), coin)} {coin} 獲得</p>
              <button className="wb-go" onClick={() => resume.current?.()}>続ける</button>
            </>}
            {modal.kind === "max" && <>
              <p className="wb-congrats">MAX WIN</p>
              <div className="wb-big num">100,000×</div>
              <p className="num">{fmt(applyMultiplier(bet, 100000), coin)} {coin}</p>
              <button className="wb-go" onClick={() => resume.current?.()}>続ける</button>
            </>}
          </div>
        </div>
      )}
    </div>
  );
}

/** ロビーに並べるゲームのサムネイル */
export function WorldBonanzaTile({ players, onOpen }: { players: number; onOpen: () => void }) {
  return (
    <button className="tile-card" onClick={onOpen} aria-label="World Bonanza を開く">
      <div className="tile-art">
        <div className="tile-flags" aria-hidden>{["B", "K", "E", "T", "H", "Q", "R", "C"].map((s, i) => { const a = (i / 8) * Math.PI * 2 - Math.PI / 2; return <span key={s} style={{ left: `${50 + 37 * Math.cos(a) - 13}%`, top: `${34 + 26 * Math.sin(a) - 7}%` }}><Symbol s={s} /></span>; })}</div>
        <div className="tile-globe" aria-hidden><Globe /></div>
        <div className="tile-title"><span>WORLD</span><em>BONANZA</em><small>OCHINKO ORIGINALS</small></div>
      </div>
      <span className="tile-live"><i />{players} プレイ中</span>
    </button>
  );
}
