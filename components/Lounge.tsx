"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { COINS, COIN_IDS, type Coin, fmt, parseUnits, toUsd } from "@/lib/coins";
import Baccarat from "./Baccarat";
import Blackjack from "./Blackjack";
import { Brand, DemoBadge } from "./Brand";
import Poker from "./Poker";
import Slots from "./Slots";
import type { Wallets } from "./types";

const GAMES = [
  { id: "slots", label: "スロット", C: Slots },
  { id: "baccarat", label: "バカラ", C: Baccarat },
  { id: "blackjack", label: "ブラックジャック", C: Blackjack },
  { id: "poker", label: "ポーカー", C: Poker },
] as const;
type Play = { id: string; game: string; coin: Coin; stake: string; payout: string; detail: string };
type LB = { name: string; netUsd: number; plays: number };
const usd = (n: number) => `${n < 0 ? "−" : ""}$${Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

export default function Lounge({ name }: { name: string }) {
  const [wallets, setWallets] = useState<Wallets | null>(null);
  const [coin, setCoin] = useState<Coin>("BTC");
  const [bets, setBets] = useState<Record<Coin, bigint>>({ BTC: COINS.BTC.defaultBet, ETH: COINS.ETH.defaultBet, USDT: COINS.USDT.defaultBet });
  const [betText, setBetText] = useState(fmt(COINS.BTC.defaultBet, "BTC"));
  const [game, setGame] = useState<(typeof GAMES)[number]["id"]>("slots");
  const [plays, setPlays] = useState<Play[]>([]);
  const [lb, setLb] = useState<LB[]>([]);
  const [bonusAt, setBonusAt] = useState(0);
  const [note, setNote] = useState("");

  const refreshLists = useCallback(() => {
    api("/api/history").then((r) => setPlays(r.plays)).catch(() => {});
    api("/api/leaderboard").then((r) => setLb(r.rows)).catch(() => {});
  }, []);
  useEffect(() => {
    api("/api/me").then((r) => { setWallets(r.wallets); setBonusAt(r.bonusAvailableAt); }).catch(() => {});
    refreshLists();
  }, [refreshLists]);

  const update = useCallback((w: Wallets, settled?: boolean) => { if (w) setWallets(w); if (settled) refreshLists(); }, [refreshLists]);

  function chooseCoin(c: Coin) { setCoin(c); setBetText(fmt(bets[c], c)); }
  function setBet(u: bigint) {
    const max = wallets ? BigInt(wallets[coin]) : u;
    const v = u < COINS[coin].min ? COINS[coin].min : u > max && max >= COINS[coin].min ? max : u;
    setBets((b) => ({ ...b, [coin]: v }));
    setBetText(fmt(v, coin));
  }
  async function claim() {
    try { const r = await api("/api/bonus", {}); setWallets(r.wallets); setBonusAt(r.bonusAvailableAt); setNote("デイリーボーナスを受け取りました。"); }
    catch (e) { setNote((e as Error).message); }
  }
  async function reset() {
    const r = await api("/api/reset", {}); setWallets(r.wallets); setNote("デモ残高を初期値に戻しました。");
  }
  async function logout() { await api("/api/auth/logout", {}); window.location.href = "/login"; }

  const bet = bets[coin];
  const Game = GAMES.find((g) => g.id === game)!.C;
  const bonusReady = Date.now() >= bonusAt;

  return (
    <div className="wrap">
      <header className="top">
        <Brand />
        <div className="hright"><DemoBadge /><span className="who">{name}</span><button className="link" onClick={logout}>ログアウト</button></div>
      </header>

      <section className="wallet" aria-label="ウォレット">
        {COIN_IDS.map((c) => (
          <button key={c} className="coin" aria-pressed={c === coin} onClick={() => chooseCoin(c)}>
            <span className="tk"><span>{c}</span><span>{c === coin ? "使用中" : ""}</span></span>
            <span className="amt num">{wallets ? fmt(wallets[c], c) : "…"}</span>
            <span className="usd num">{wallets ? `≈ ${usd(toUsd(wallets[c], c))}` : ""}</span>
          </button>
        ))}
        <button className="bonus" onClick={claim} disabled={!bonusReady}>
          {bonusReady ? "デイリーボーナスを受け取る" : `次のボーナス ${new Date(bonusAt).toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" })}`}
        </button>
      </section>
      {note && <p className="who" style={{ margin: 0 }} aria-live="polite">{note}</p>}

      <nav className="tabs" role="tablist">
        {GAMES.map((g) => <button key={g.id} className="tab" role="tab" aria-selected={g.id === game} onClick={() => setGame(g.id)}>{g.label}</button>)}
      </nav>

      <section className="table">
        <div className="betbar">
          <label htmlFor="bet">{game === "baccarat" ? "チップ1枚あたりの額" : "ベット額"}</label>
          <div className="betin">
            <input id="bet" inputMode="decimal" autoComplete="off" value={betText} onChange={(e) => setBetText(e.target.value)}
              onBlur={() => { const u = parseUnits(betText, coin); u === null ? setBetText(fmt(bet, coin)) : setBet(u); }} />
            <b>{coin}</b>
          </div>
          <button className="chipbtn" onClick={() => setBet(COINS[coin].min)}>MIN</button>
          <button className="chipbtn" onClick={() => setBet(bet / 2n)}>½</button>
          <button className="chipbtn" onClick={() => setBet(bet * 2n)}>2×</button>
          <button className="chipbtn" onClick={() => wallets && setBet(BigInt(wallets[coin]))}>MAX</button>
        </div>
        <Game key={game} coin={coin} bet={bet} update={update} />
      </section>

      <div className="panels">
        <section className="ledger">
          <div className="ledger-head"><h2>プレイ履歴</h2><button className="link" onClick={reset}>デモ残高をリセット</button></div>
          <div>
            {plays.length ? plays.map((p) => {
              const net = BigInt(p.payout) - BigInt(p.stake);
              return (
                <div className="row" key={p.id}>
                  <span>{p.game} ・ {p.detail}</span>
                  <span className="num">{fmt(p.stake, p.coin)} {p.coin}</span>
                  <span className={`num ${net > 0n ? "p" : net < 0n ? "n" : ""}`}>{net > 0n ? "+" : ""}{fmt(net, p.coin)}</span>
                </div>
              );
            }) : <div className="empty">まだプレイしていません。上のテーブルで1回遊ぶとここに記録されます。</div>}
          </div>
        </section>
        <section className="ledger">
          <div className="ledger-head"><h2>週間ランキング</h2><span className="who">7日間の収支（ドル換算）</span></div>
          <div>
            {lb.length ? lb.map((r, i) => (
              <div className="row lb" key={i}>
                <span className="num">{i + 1}</span><span>{r.name} <span className="who">・{r.plays}回</span></span>
                <span className={`num ${r.netUsd > 0 ? "p" : r.netUsd < 0 ? "n" : ""}`}>{usd(r.netUsd)}</span>
              </div>
            )) : <div className="empty">今週はまだ誰もプレイしていません。</div>}
          </div>
        </section>
      </div>

      <p className="foot">Block Lounge はデモ用のゲームです。表示している BTC・ETH・USDT は練習用の残高で、入金・出金・換金はできません。</p>
    </div>
  );
}
