"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { BRAND } from "@/lib/brand";
import { COINS, COIN_IDS, type Coin, fmt, parseUnits, toUsd } from "@/lib/coins";
import Baccarat from "./Baccarat";
import Blackjack from "./Blackjack";
import Crash from "./Crash";
import { isMuted, setMuted, sfx } from "@/lib/sound";
import { Brand, DemoBadge } from "./Brand";
import Dice from "./Dice";
import DragonTiger from "./DragonTiger";
import Football from "./Football";
import Penalty from "./Penalty";
import WheelShow from "./WheelShow";
import Holdem from "./Holdem";
import { setMotion, useMotion } from "@/lib/motion";
import FairPanel from "./FairPanel";
import Limbo from "./Limbo";
import Mines from "./Mines";
import Plinko from "./Plinko";
import Poker from "./Poker";
import { Field } from "./Shell";
import CyberHeist from "./slots/CyberHeist";
import DeepSea from "./slots/DeepSea";
import type { SlotCommonProps } from "./slots/SlotFrame";
import LuckyDragon from "./slots/LuckyDragon";
import SunTemple from "./slots/SunTemple";
import SushiCluster from "./slots/SushiCluster";
import WorldBonanza, { WorldBonanzaTile } from "./slots/WorldBonanza";
import { TileArt, TileArt2 } from "./slots/art";
import type { GameProps, Wallets } from "./types";

type GameId = "lobby" | "wheel" | "dragontiger" | "penalty" | "football" | "holdem" | "crash" | "dice" | "limbo" | "mines" | "plinko" | "slots" | "baccarat" | "blackjack" | "poker";
const GROUPS: { title: string; games: { id: GameId; label: string; glyph: string; C: (p: GameProps) => React.ReactNode }[] }[] = [
  { title: "ホーム", games: [{ id: "lobby", label: "ロビー", glyph: "⌂", C: () => null }] },
  { title: "オリジナル", games: [
    { id: "crash", label: "クラッシュ", glyph: "↯", C: Crash },
    { id: "dice", label: "ダイス", glyph: "⚄", C: Dice },
    { id: "limbo", label: "リンボ", glyph: "↗", C: Limbo },
    { id: "mines", label: "マインズ", glyph: "◆", C: Mines },
    { id: "plinko", label: "プリンコ", glyph: "∴", C: Plinko },
  ] },
  { title: "ゲームショー", games: [{ id: "wheel", label: "Lucky Wheel Show", glyph: "◎", C: WheelShow }] },
  { title: "スポーツ", games: [
    { id: "penalty", label: "PKチャレンジ", glyph: "⚽", C: Penalty },
    { id: "football", label: "バーチャルサッカー", glyph: "FC", C: Football },
  ] },
  { title: "テーブル・スロット", games: [
    { id: "slots", label: "スロット", glyph: "7", C: () => null },
    { id: "baccarat", label: "バカラ", glyph: "♦", C: Baccarat },
    { id: "blackjack", label: "ブラックジャック", glyph: "♠", C: Blackjack },
    { id: "dragontiger", label: "ドラゴンタイガー", glyph: "龍", C: DragonTiger },
    { id: "holdem", label: "テキサスホールデム", glyph: "♥", C: Holdem },
    { id: "poker", label: "ビデオポーカー", glyph: "♣", C: Poker },
  ] },
];
const ALL = GROUPS.flatMap((g) => g.games);
const SLOTS: { id: string; name: string; tag: string; maxWin: string; C: (p: SlotCommonProps) => React.ReactNode; Art: () => React.ReactNode }[] = [
  { id: "world-bonanza", name: "World Bonanza", tag: "どこでも8個・連鎖・倍率ボム", maxWin: "100,000×", C: WorldBonanza, Art: WorldBonanzaTile },
  { id: "sushi-cluster", name: "Sushi Cluster", tag: "クラスター・倍率スポット", maxWin: "25,000×", C: SushiCluster, Art: () => <TileArt id="sushi-cluster" /> },
  { id: "deep-sea-haul", name: "Deep Sea Haul", tag: "10ライン・賞金回収", maxWin: "20,000×", C: DeepSea, Art: () => <TileArt id="deep-sea-haul" /> },
  { id: "cyber-heist", name: "Cyber Heist", tag: "1024通り・固定ワイルド", maxWin: "50,000×", C: CyberHeist, Art: () => <TileArt id="cyber-heist" /> },
  { id: "lucky-dragon", name: "Lucky Dragon", tag: "ホールド＆ウィン・ジャックポット", maxWin: "5,000×", C: LuckyDragon, Art: () => <TileArt2 id="lucky-dragon" /> },
  { id: "sun-temple", name: "Sun Temple Megaways", tag: "メガウェイズ・倍率持ち越し", maxWin: "30,000×", C: SunTemple, Art: () => <TileArt2 id="sun-temple" /> },
];
type Play = { id: string; game: string; coin: Coin; stake: string; payout: string; detail: string; nonce: number | null };
type Feed = { id: string; name: string; game: string; coin: Coin; stake: string; payout: string; mult: number };
type LB = { name: string; netUsd: number; plays: number };
const usd = (n: number) => `${n < 0 ? "−" : ""}$${Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

export default function Lounge({ name, verifiedNow }: { name: string; verifiedNow?: boolean }) {
  const [wallets, setWallets] = useState<Wallets | null>(null);
  const [coin, setCoin] = useState<Coin>("BTC");
  const [walletOpen, setWalletOpen] = useState(false);
  const [bets, setBets] = useState<Record<Coin, bigint>>({ BTC: COINS.BTC.defaultBet, ETH: COINS.ETH.defaultBet, USDT: COINS.USDT.defaultBet });
  const [betText, setBetText] = useState(fmt(COINS.BTC.defaultBet, "BTC"));
  const [game, setGame] = useState<GameId>("lobby");
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"feed" | "mine" | "rank">("feed");
  const [plays, setPlays] = useState<Play[]>([]);
  const [feed, setFeed] = useState<Feed[]>([]);
  const [lb, setLb] = useState<LB[]>([]);
  const [bonusAt, setBonusAt] = useState(0);
  const [slotOpen, setSlotOpen] = useState<string | null>(null);
  const [players, setPlayers] = useState<Record<string, number>>({});
  const [note, setNote] = useState(verifiedNow ? "メールアドレスの確認が完了しました。デモ残高で遊べます。" : "");
  const [muted, setMutedState] = useState(false);
  const motion = useMotion();
  useEffect(() => setMutedState(isMuted()), []);
  const walletRef = useRef<HTMLDivElement>(null);

  const refreshLists = useCallback(() => {
    api("/api/history").then((r) => setPlays(r.plays)).catch(() => {});
    api("/api/feed").then((r) => setFeed(r.rows)).catch(() => {});
    api("/api/leaderboard").then((r) => setLb(r.rows)).catch(() => {});
  }, []);
  useEffect(() => {
    try { const g = localStorage.getItem("bl.game") as GameId | null; if (g && ALL.some((x) => x.id === g)) setGame(g); } catch {}
    api("/api/me").then((r) => { setWallets(r.wallets); setBonusAt(r.bonusAvailableAt); }).catch(() => {});
    refreshLists();
    const loadPlayers = () => api("/api/slots/players").then((r) => setPlayers(r)).catch(() => {});
    void loadPlayers();
    const t = setInterval(() => { api("/api/feed").then((r) => setFeed(r.rows)).catch(() => {}); void loadPlayers(); }, 8000);
    const close = (e: MouseEvent) => { if (!walletRef.current?.contains(e.target as Node)) setWalletOpen(false); };
    document.addEventListener("click", close);
    return () => { clearInterval(t); document.removeEventListener("click", close); };
  }, [refreshLists]);

  const update = useCallback((w: Wallets | null, settled?: boolean) => { if (w) setWallets(w); if (settled) refreshLists(); }, [refreshLists]);
  function pickGame(g: GameId) { setGame(g); try { localStorage.setItem("bl.game", g); } catch {} }
  function chooseCoin(c: Coin) { setCoin(c); setBetText(fmt(bets[c], c)); setWalletOpen(false); }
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
  async function reset() { const r = await api("/api/reset", {}); setWallets(r.wallets); setNote("デモ残高を初期値に戻しました。"); refreshLists(); }
  async function logout() { await api("/api/auth/logout", {}); window.location.href = "/login"; }

  const bet = bets[coin];
  const cur = ALL.find((g) => g.id === game)!;
  const Game = cur.C;
  const OpenSlot = SLOTS.find((s) => s.id === slotOpen)?.C;
  const match = (text: string) => !query.trim() || text.toLowerCase().includes(query.trim().toLowerCase());
  function openSlot(id: string) {
    setSlotOpen(id);
    try { document.documentElement.requestFullscreen?.().catch(() => {}); } catch {}
  }
  const bonusReady = Date.now() >= bonusAt;

  const betField = (
    <Field label={game === "baccarat" ? "チップ1枚の額" : "ベット額"} hint={wallets ? `≈ ${usd(toUsd(bet, coin))}` : undefined}>
      <div className="betin">
        <input id="bet" inputMode="decimal" autoComplete="off" value={betText} onChange={(e) => setBetText(e.target.value)}
          onBlur={() => { const u = parseUnits(betText, coin); u === null ? setBetText(fmt(bet, coin)) : setBet(u); }} />
        <b>{coin}</b>
        <button className="mini" onClick={() => setBet(bet / 2n)}>½</button>
        <button className="mini" onClick={() => setBet(bet * 2n)}>2×</button>
        <button className="mini" onClick={() => wallets && setBet(BigInt(wallets[coin]))}>MAX</button>
      </div>
    </Field>
  );

  return (
    <div className="app">
      <aside className="side">
        <Brand />
        {GROUPS.map((g) => (
          <nav key={g.title} className="navgroup" aria-label={g.title}>
            <span className="navtitle">{g.title}</span>
            {g.games.map((x) => (
              <button key={x.id} className="navitem" aria-current={x.id === game ? "page" : undefined} onClick={() => pickGame(x.id)}>
                <span className="glyph">{x.glyph}</span>{x.label}
              </button>
            ))}
          </nav>
        ))}
        <button className="bonus" onClick={claim} disabled={!bonusReady}>
          {bonusReady ? "デイリーボーナスを受け取る" : `次のボーナス ${new Date(bonusAt).toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" })}`}
        </button>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="mbrand"><Brand /></div>
          <div className="walletbox" ref={walletRef}>
            <button className="walletbtn" onClick={() => setWalletOpen(!walletOpen)} aria-expanded={walletOpen}>
              <span className="num">{wallets ? fmt(wallets[coin], coin) : "…"}</span><b>{coin}</b><span aria-hidden>▾</span>
            </button>
            {walletOpen && (
              <div className="walletmenu" role="menu">
                {COIN_IDS.map((c) => (
                  <button key={c} role="menuitem" className="wrow" aria-current={c === coin} onClick={() => chooseCoin(c)}>
                    <b>{c}</b><span className="num">{wallets ? fmt(wallets[c], c) : ""}</span>
                    <span className="num who">{wallets ? `≈ ${usd(toUsd(wallets[c], c))}` : ""}</span>
                  </button>
                ))}
                <button className="wrow link" onClick={reset}>デモ残高をリセット</button>
              </div>
            )}
          </div>
          <div className="hright"><button className="link" onClick={() => setMotion(!motion)} aria-pressed={motion}>{motion ? "アニメ：オン" : "アニメ：オフ"}</button><button className="link" onClick={() => { setMuted(!muted); setMutedState(!muted); if (muted) sfx("win"); }} aria-pressed={!muted}>{muted ? "効果音：オフ" : "効果音：オン"}</button><DemoBadge /><span className="who">{name}</span><button className="link" onClick={logout}>ログアウト</button></div>
        </header>

        <nav className="mtabs" aria-label="ゲーム">
          {ALL.map((x) => <button key={x.id} className="tab" aria-selected={x.id === game} onClick={() => pickGame(x.id)}>{x.label}</button>)}
        </nav>
        <div className="mbonus"><button className="bonus" onClick={claim} disabled={!bonusReady}>{bonusReady ? "デイリーボーナスを受け取る" : "ボーナスは受け取り済み"}</button></div>
        {note && <p className="who" style={{ margin: 0 }} aria-live="polite">{note}</p>}

        {game === "lobby" || game === "slots" ? (
          <section className="lobby" aria-label={game === "lobby" ? "ロビー" : "スロット"}>
            <div className="lobby-head">
              <h1 className="gtitle">{game === "lobby" ? "ロビー" : "スロット"}</h1>
              <input id="game-search" className="search" type="search" placeholder="ゲームを検索" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            {[
              { title: "スロット", show: true, items: SLOTS.filter((s) => match(s.name + s.tag)).map((s) => (
                <button key={s.id} className="tile-card" onClick={() => openSlot(s.id)} aria-label={`${s.name} を開く`}>
                  <s.Art />
                  <span className="tile-name">{s.name}</span>
                  <span className="tile-meta"><span className="tile-live"><i />{players[s.id] ?? 0} プレイ中</span><span>最大 {s.maxWin}</span></span>
                  <span className="tile-tag">{s.tag}</span>
                </button>)) },
              ...GROUPS.slice(1).map((g) => ({ title: g.title, show: game === "lobby", items: g.games.filter((x) => x.id !== "slots" && match(x.label)).map((x) => (
                <button key={x.id} className="tile-card" onClick={() => pickGame(x.id)} aria-label={`${x.label} を開く`}>
                  <div className={`tile-art t-game t-${x.id}`}><span className="tile-glyph">{x.glyph}</span></div>
                  <span className="tile-name">{x.label}</span>
                </button>)) })),
            ].filter((sec) => sec.show && sec.items.length).map((sec) => (
              <div key={sec.title} className="lobby-sec">
                <h2>{sec.title === "テーブル・スロット" ? "テーブル" : sec.title}</h2>
                <div className="tiles">{sec.items}</div>
              </div>
            ))}
            {query && !SLOTS.some((s) => match(s.name + s.tag)) && !ALL.some((x) => match(x.label)) && <p className="empty">「{query}」に一致するゲームはありません。</p>}
          </section>
        ) : (
          <section className="game" aria-label={cur.label}>
            <h1 className="gtitle">{cur.label}</h1>
            <Game key={game} coin={coin} bet={bet} betField={betField} update={update} />
          </section>
        )}
        {OpenSlot && <OpenSlot coin={coin} bet={bet} setBet={setBet} wallets={wallets} update={update}
          onClose={() => { setSlotOpen(null); try { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch {} }} />}

        <section className="ledger">
          <div className="tabs" role="tablist">
            <button className="tab" role="tab" aria-selected={tab === "feed"} onClick={() => setTab("feed")}>みんなのベット</button>
            <button className="tab" role="tab" aria-selected={tab === "mine"} onClick={() => setTab("mine")}>自分の履歴</button>
            <button className="tab" role="tab" aria-selected={tab === "rank"} onClick={() => setTab("rank")}>週間ランキング</button>
          </div>
          <div className="tablewrap">
            {tab === "feed" && (feed.length ? (
              <table className="bets"><thead><tr><th>ゲーム</th><th>プレイヤー</th><th className="r">ベット額</th><th className="r">倍率</th><th className="r">損益</th></tr></thead>
                <tbody>{feed.map((f) => { const net = BigInt(f.payout) - BigInt(f.stake); return (
                  <tr key={f.id}><td>{f.game}</td><td>{f.name}</td><td className="r num">{fmt(f.stake, f.coin)} {f.coin}</td><td className="r num">{f.mult.toFixed(2)}×</td>
                    <td className={`r num ${net > 0n ? "p" : net < 0n ? "n" : ""}`}>{net > 0n ? "+" : ""}{fmt(net, f.coin)}</td></tr>); })}</tbody></table>
            ) : <div className="empty">まだ誰もベットしていません。</div>)}
            {tab === "mine" && (plays.length ? (
              <table className="bets"><thead><tr><th>ゲーム</th><th>結果</th><th className="r">ベット額</th><th className="r">損益</th><th className="r">ノンス</th></tr></thead>
                <tbody>{plays.map((p) => { const net = BigInt(p.payout) - BigInt(p.stake); return (
                  <tr key={p.id}><td>{p.game}</td><td>{p.detail}</td><td className="r num">{fmt(p.stake, p.coin)} {p.coin}</td>
                    <td className={`r num ${net > 0n ? "p" : net < 0n ? "n" : ""}`}>{net > 0n ? "+" : ""}{fmt(net, p.coin)}</td><td className="r num">{p.nonce ?? "—"}</td></tr>); })}</tbody></table>
            ) : <div className="empty">まだプレイしていません。上のゲームで1回遊ぶとここに記録されます。</div>)}
            {tab === "rank" && (lb.length ? (
              <table className="bets"><thead><tr><th>#</th><th>プレイヤー</th><th className="r">回数</th><th className="r">7日間の収支（ドル換算）</th></tr></thead>
                <tbody>{lb.map((r, i) => (
                  <tr key={i}><td className="num">{i + 1}</td><td>{r.name}</td><td className="r num">{r.plays}</td><td className={`r num ${r.netUsd > 0 ? "p" : r.netUsd < 0 ? "n" : ""}`}>{usd(r.netUsd)}</td></tr>))}</tbody></table>
            ) : <div className="empty">今週はまだ誰もプレイしていません。</div>)}
          </div>
        </section>

        <FairPanel />
        <p className="foot">{BRAND} はデモ用のゲームです。表示している BTC・ETH・USDT は練習用の残高で、入金・出金・換金はできません。</p>
      </div>
    </div>
  );
}
