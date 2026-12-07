"use client";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { COINS, type Coin, fmt } from "@/lib/coins";
import { applyMultiplier } from "@/lib/fair-shared";
import { motionOn } from "@/lib/motion";
import { musicOn, playMusic, setMusicOn, stopMusic } from "@/lib/music";
import type { TrackName } from "@/lib/music-engine";
import { sfx, sfxResult } from "@/lib/sound";
import { beforePayout, type Wallets } from "../types";

export type SlotMeta = { id: string; name: string; maxWin: number; buys: { id: string; label: string; cost: number; desc: string }[]; ante?: { label: string; factor: number; desc: string }; pays?: { heads: string[]; rows: { s: string; v: number[] }[] } };
export type SlotRes = { total: number; capped: boolean; freeAwarded: number; maxWin: number; payout: string; stake: string; wallets: Wallets } & Record<string, any>;

export type Helpers = {
  /** 演出の待ち時間（ターボ中は短く、スキップ中・アニメオフは0） */
  pause: (ms: number) => Promise<void>;
  skipping: () => boolean;
  banner: (text: string, ms?: number) => Promise<void>;
  setWon: (x: number) => void;
  /** フリースピン突入の演出（タップ待ち、オート・スキップ中は自動で進む） */
  fsIntro: (n: number, label: string) => Promise<void>;
};

export type SlotCommonProps = { coin: Coin; bet: bigint; setBet: (u: bigint) => void; wallets: Wallets | null; update: (w: Wallets | null, settled?: boolean) => void; onClose: () => void };

type Props = SlotCommonProps & {
  id: string;
  theme: string;
  logo: ReactNode;
  strip: string;
  board: ReactNode;
  /** 遊び方の説明（配当表はサーバーの設定から自動で表示） */
  info: ReactNode;
  sym: (s: string) => ReactNode;
  names: Record<string, string>;
  music: { base: TrackName; free: TrackName };
  /** 新しい結果を受け取ったら、盤面を動かして演出する */
  animate: (r: SlotRes, h: Helpers) => Promise<void>;
  /** スピン開始時（盤面のリセットなど） */
  onStart?: () => void;
};

type Modal = null | "buy" | "auto" | "info" | "bet" | { fsIntro: number; label: string } | { fsEnd: number } | { max: number };
const LEVELS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000];

export default function SlotFrame(p: Props) {
  const { coin, bet, setBet, wallets, update, onClose } = p;
  const [meta, setMeta] = useState<SlotMeta | null>(null);
  const [busy, setBusy] = useState(false);
  const [won, setWon] = useState(0);
  const [bannerText, setBannerText] = useState<string | null>(null);
  const [modal, setModal] = useState<Modal>(null);
  const [ante, setAnte] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [autoLeft, setAutoLeft] = useState<number | null>(null);
  const [music, setMusic] = useState(true);
  const [note, setNote] = useState<{ text: string; tone?: string } | null>(null);
  const [stats, setStats] = useState({ spins: 0, net: 0n });
  const resume = useRef<(() => void) | null>(null);
  const skip = useRef(false);
  const autoStop = useRef(false);
  const turboRef = useRef(false);
  const autoRef = useRef(false);
  const busyRef = useRef(false);
  turboRef.current = turbo;

  useEffect(() => {
    api<SlotMeta>(`/api/games/slot/${p.id}`).then(setMeta).catch(() => {});
    setMusic(musicOn());
    playMusic(p.music.base);
    document.body.style.overflow = "hidden";
    return () => { stopMusic(); document.body.style.overflow = ""; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // キーボード：スペースでスピン（演出中なら早送り）、Esc でロビーへ
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.code === "Space") {
        e.preventDefault();
        if (resume.current) resume.current();
        else if (busyRef.current) skip.current = true;
        else if (!modal) void run();
      } else if (e.key === "Escape") { if (modal && typeof modal === "string") setModal(null); else if (!busyRef.current) onClose(); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const helpers: Helpers = {
    pause: (ms) => (skip.current || !motionOn() ? Promise.resolve() : new Promise((ok) => setTimeout(ok, turboRef.current ? ms * 0.4 : ms))),
    skipping: () => skip.current || !motionOn(),
    banner: async (text, ms = 1000) => { setBannerText(text); await helpers.pause(ms); setBannerText(null); },
    setWon,
    fsIntro: async (n, label) => {
      setModal({ fsIntro: n, label }); sfx("bigwin");
      await waitTap();
      playMusic(p.music.free);
    },
  };
  const waitTap = () => new Promise<void>((ok) => {
    resume.current = () => { resume.current = null; setModal(null); ok(); };
    if (autoRef.current || skip.current || !motionOn()) setTimeout(() => resume.current?.(), motionOn() && !skip.current ? 1800 : 350);
  });

  async function run(buy: string | null = null): Promise<boolean> {
    if (busyRef.current) return false;
    busyRef.current = true; setBusy(true); skip.current = false;
    setWon(0); setNote(null); setBannerText(null); p.onStart?.();
    sfx("bet");
    try {
      const r = await api<SlotRes>(`/api/games/slot/${p.id}`, { coin, bet: bet.toString(), ante: ante && !buy, buy });
      update(beforePayout(r.wallets, coin, r.payout)); // 勝ち分は演出が終わってから反映
      await p.animate(r, helpers);
      if (r.capped) { setModal({ max: r.maxWin }); sfx("bigwin"); await waitTap(); }
      else if (r.freeAwarded) { setModal({ fsEnd: r.total }); sfxResult(r.stake, r.payout); await waitTap(); }
      else sfxResult(r.stake, r.payout);
      if (r.freeAwarded) playMusic(p.music.base);
      setWon(r.total);
      const net = BigInt(r.payout) - BigInt(r.stake);
      setStats((s) => ({ spins: s.spins + 1, net: s.net + net }));
      setNote({ text: r.total > 0 ? `${r.total.toLocaleString()}× 獲得：${net >= 0n ? "+" : ""}${fmt(net, coin)} ${coin}` : "ハズレ", tone: net > 0n ? "win" : net < 0n ? "lose" : "" });
      update(r.wallets, true);
      return true;
    } catch (e) {
      setNote({ text: (e as Error).message, tone: "lose" });
      return false;
    } finally {
      busyRef.current = false; setBusy(false); skip.current = false;
    }
  }

  async function startAuto(n: number) {
    setModal(null);
    autoStop.current = false; autoRef.current = true;
    for (let i = 0; n === 0 || i < n; i++) {
      if (autoStop.current) break;
      setAutoLeft(n === 0 ? -1 : n - i);
      if (!(await run())) break;
      await helpers.pause(250);
    }
    autoRef.current = false;
    setAutoLeft(null);
  }

  const balance = wallets ? BigInt(wallets[coin]) : 0n;
  const anteFactor = meta?.ante && ante ? meta.ante.factor : 1;
  const stakeNow = (bet * BigInt(Math.round(anteFactor * 100))) / 100n;
  const min = COINS[coin].min;
  const levels = LEVELS.map((k) => min * BigInt(k)).filter((v) => v <= balance || v === min);
  const step = (up: boolean) => {
    sfx("tick");
    const i = levels.findIndex((v) => v >= bet);
    const cur = i < 0 ? levels.length - 1 : i;
    setBet(levels[Math.max(0, Math.min(levels.length - 1, up ? (levels[cur] > bet ? cur : cur + 1) : cur - 1))] ?? min);
  };

  return (
    <div className={`wb ${p.theme}`} role="dialog" aria-label={p.id}>
      <header className="wb-top">
        <button className="wb-back" onClick={onClose} disabled={busy}>← ロビー</button>
        <b>{meta?.name ?? ""}</b>
        <div className="wb-tools">
          <button onClick={() => { setMusicOn(!music); setMusic(!music); if (!music) playMusic(p.music.base); }} aria-pressed={music}>{music ? "♪ BGM" : "♪ オフ"}</button>
          <button onClick={() => setModal("info")}>i 遊び方</button>
          <span className="demo-mini">DEMO</span>
        </div>
      </header>

      <div className="wb-body">
        <div className="wb-logo" aria-hidden>{p.logo}</div>
        <div className="wb-strip">{p.strip}</div>
        <div className="wb-main">
          {meta && (meta.buys.length > 0 || meta.ante) && (
            <div className="wb-side">
              {meta.buys.length > 0 && (
                <button className="wb-buy" onClick={() => setModal("buy")} disabled={busy || ante}>
                  <b>機能を購入</b><small>{meta.buys.map((b) => `${b.cost}×`).join(" / ")}</small>
                </button>
              )}
              {meta.ante && (
                <button className={`wb-ante ${ante ? "on" : ""}`} onClick={() => { sfx("tick"); setAnte(!ante); }} disabled={busy} aria-pressed={ante}>
                  <b>{meta.ante.label} {ante ? "ON" : "OFF"}</b><small>ベット×{meta.ante.factor}・{meta.ante.desc}</small>
                </button>
              )}
            </div>
          )}
          <div className="wb-boardwrap" onClick={() => { if (busyRef.current && !resume.current) skip.current = true; }}>
            {p.board}
            {bannerText && <div className="wb-banner">{bannerText}</div>}
            {busy && !autoLeft && <div className="wb-skiphint">タップで早送り</div>}
          </div>
        </div>

        <div className={`wb-win num ${note?.tone ?? ""}`}>
          {won > 0 ? <>獲得 {won.toLocaleString()}× ・ {fmt(applyMultiplier(bet, Math.min(won, meta?.maxWin ?? won)), coin)} {coin}</> : note?.text ?? " "}
        </div>

        <div className="wb-bar">
          <div className="wb-credit"><small>クレジット</small><b className="num">{fmt(balance, coin)} {coin}</b>
            <small className={`num ${stats.net > 0n ? "p" : stats.net < 0n ? "n" : ""}`}>今回 {stats.spins}回 ・ {stats.net > 0n ? "+" : ""}{fmt(stats.net, coin)}</small></div>
          <div className="wb-bet">
            <button onClick={() => step(false)} disabled={busy} aria-label="ベットを下げる">−</button>
            <button className="wb-betval" onClick={() => setModal("bet")} disabled={busy}><small>ベット{ante ? "（込み）" : ""} ▾</small><b className="num">{fmt(stakeNow, coin)}</b></button>
            <button onClick={() => step(true)} disabled={busy} aria-label="ベットを上げる">＋</button>
          </div>
          <button className="wb-spin" onClick={() => { if (busy) skip.current = true; else void run(); }} disabled={autoLeft !== null} aria-label={busy ? "早送り" : "スピン"}>
            <svg viewBox="0 0 24 24" aria-hidden className={busy ? "spinning" : ""}><path d="M12 4a8 8 0 1 1-7.4 5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /><path d="M3 4v5h5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <div className="wb-mini">
            <button className={`wb-turbo ${turbo ? "on" : ""}`} onClick={() => setTurbo(!turbo)} aria-pressed={turbo}>⚡ ターボ</button>
            {autoLeft !== null
              ? <button className="wb-auto on" onClick={() => { autoStop.current = true; }}>停止 {autoLeft < 0 ? "∞" : autoLeft}</button>
              : <button className="wb-auto" onClick={() => setModal("auto")} disabled={busy}>オート</button>}
          </div>
        </div>
        <p className="wb-note">練習用の特別設定：カンスト（{(meta?.maxWin ?? 0).toLocaleString()}倍）確率 1/2。実際のスロットではありえない確率です ・ スペースキーでスピン ・ デモ残高のみ・換金不可</p>
      </div>

      {modal && (
        <div className="wb-modal" onClick={() => { if (typeof modal === "string") setModal(null); }}>
          <div className={`wb-card ${typeof modal === "string" ? modal : "fsIntro" in modal ? "fsIntro" : "max" in modal ? "max" : "fsEnd"}`} onClick={(e) => e.stopPropagation()}>
            {modal === "buy" && meta && <>
              <h2>機能を購入</h2>
              {meta.buys.map((b, i) => (
                <button key={b.id} className={`wb-opt ${i ? "super" : ""}`} onClick={() => { setModal(null); void run(b.id); }} disabled={balance < bet * BigInt(b.cost)}>
                  <b>{b.label}</b><span className="num">{fmt(bet * BigInt(b.cost), coin)} {coin}</span><small>ベットの{b.cost}倍・{b.desc}</small>
                </button>
              ))}
              <button className="wb-close" onClick={() => setModal(null)}>閉じる</button>
            </>}
            {modal === "bet" && <>
              <h2>ベット額を選ぶ</h2>
              <div className="wb-levels">{levels.map((v) => (
                <button key={v.toString()} className={`num ${v === bet ? "on" : ""}`} onClick={() => { setBet(v); setModal(null); }}>{fmt(v, coin)}</button>
              ))}</div>
              <button className="wb-close" onClick={() => setModal(null)}>閉じる</button>
            </>}
            {modal === "auto" && <>
              <h2>オートスピン</h2>
              <div className="wb-autos">{[10, 25, 50, 100, 0].map((n) => <button key={n} onClick={() => void startAuto(n)}>{n === 0 ? "∞" : `${n}回`}</button>)}</div>
              <p className="wb-small">フリースピンの開始画面も自動で進みます。止めるときは「停止」を押してください。</p>
              <button className="wb-close" onClick={() => setModal(null)}>閉じる</button>
            </>}
            {modal === "info" && <>
              <h2>{meta?.name} の遊び方</h2>
              {meta?.pays && <div className="wb-pays" style={{ ["--n" as string]: meta.pays.heads.length }}>
                <div className="wb-payh"><span />{meta.pays.heads.map((h) => <span key={h}>{h}</span>)}</div>
                {meta.pays.rows.map((r) => <div key={r.s} className="wb-payrow"><span className="wb-payflag"><span className="paysym">{p.sym(r.s)}</span><small>{p.names[r.s]}</small></span>{r.v.map((x, i) => <b key={i} className="num">{x}×</b>)}</div>)}
              </div>}
              <p className="wb-small">{p.info}</p><button className="wb-close" onClick={() => setModal(null)}>閉じる</button></>}
            {typeof modal === "object" && "fsIntro" in modal && <>
              <p className="wb-congrats">おめでとうございます！</p>
              <div className="wb-big">{modal.fsIntro}</div>
              <p>{modal.label}獲得</p>
              <button className="wb-go" onClick={() => resume.current?.()}>スタート</button>
            </>}
            {typeof modal === "object" && "fsEnd" in modal && <>
              <p className="wb-congrats">フリースピン終了</p>
              <div className="wb-big num">{modal.fsEnd.toLocaleString()}×</div>
              <p className="num">{fmt(applyMultiplier(bet, modal.fsEnd), coin)} {coin} 獲得</p>
              <button className="wb-go" onClick={() => resume.current?.()}>続ける</button>
            </>}
            {typeof modal === "object" && "max" in modal && <>
              <p className="wb-congrats">MAX WIN</p>
              <div className="wb-big num">{modal.max.toLocaleString()}×</div>
              <p className="num">{fmt(applyMultiplier(bet, modal.max), coin)} {coin}</p>
              <button className="wb-go" onClick={() => resume.current?.()}>続ける</button>
            </>}
          </div>
        </div>
      )}
    </div>
  );
}

/** 消えたマスの分だけ、残ったマスが何段落ちるか（新しいマスは上から入る） */
export function shiftsAfter(removed: Set<number>, cols: number, rows: number): number[] {
  const sh = new Array(cols * rows).fill(0);
  for (let c = 0; c < cols; c++) {
    const keep: number[] = [];
    for (let r = 0; r < rows; r++) if (!removed.has(r * cols + c)) keep.push(r);
    const k = rows - keep.length;
    for (let r = 0; r < rows; r++) sh[r * cols + c] = r < k ? k : r - keep[r - k];
  }
  return sh;
}
