"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { fmt } from "@/lib/coins";
import { applyMultiplier } from "@/lib/fair-shared";
import { motionOn, pause } from "@/lib/motion";
import { playMusic, stopMusic } from "@/lib/music";
import { sfx, sfxResult } from "@/lib/sound";
import Shell from "./Shell";
import { beforePayout, type GameProps, type Msg, tone } from "./types";

type Team = { id: string; name: string; c: string[] };
type Fixture = { home: string; away: string; odds: { home: number; draw: number; away: number } };
type Pick = "home" | "draw" | "away";
type Res = { gh: number; ga: number; goals: { team: string; min: number }[]; chances: { team: string; min: number }[]; result: Pick; odds: number; payout: string; stake: string; wallets: any };

const Badge = ({ t }: { t?: Team }) => <span className="badge" style={{ background: `linear-gradient(135deg, ${t?.c[0]} 50%, ${t?.c[1]} 50%)` }} aria-hidden />;

export default function Football({ coin, bet, betField, update }: GameProps) {
  const [teams, setTeams] = useState<Team[]>([]);
  const [fx, setFx] = useState<Fixture[]>([]);
  const [sel, setSel] = useState<{ f: number; pick: Pick } | null>(null);
  const [live, setLive] = useState<{ f: Fixture; min: number; h: number; a: number; feed: string[]; done: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>({ text: "試合とオッズを選んで「キックオフ」。勝ち・引き分け・負けに賭けます（90分の試合を約12秒で再生）。" });
  const T = (id: string) => teams.find((t) => t.id === id);

  const load = () => api<{ fixtures: Fixture[]; teams: Team[] }>("/api/games/football").then((r) => { setFx(r.fixtures); setTeams(r.teams); setSel(null); }).catch(() => {});
  useEffect(() => { void load(); playMusic("stadium"); return () => stopMusic(); }, []);

  async function kickoff() {
    if (!sel) return;
    const f = fx[sel.f];
    setBusy(true);
    try {
      const r = await api<Res>("/api/games/football", { coin, bet: bet.toString(), home: f.home, away: f.away, pick: sel.pick });
      update(beforePayout(r.wallets, coin, r.payout));
      const H = T(f.home)!, A = T(f.away)!;
      const events = [
        ...r.goals.map((g) => ({ ...g, goal: true })),
        ...r.chances.map((c) => ({ ...c, goal: false })),
      ].sort((x, y) => x.min - y.min);
      let h = 0, a = 0;
      const feed: string[] = [`キックオフ！ ${H.name} 対 ${A.name}`];
      setLive({ f, min: 0, h, a, feed: [...feed], done: false }); sfx("bet");
      const step = motionOn() ? 12000 / 90 : 0;
      let ei = 0;
      for (let m = 1; m <= 90; m++) {
        if (step) await pause(step);
        while (ei < events.length && events[ei].min <= m) {
          const e = events[ei++], name = T(e.team)!.name;
          if (e.goal) { if (e.team === f.home) h++; else a++; feed.unshift(`${e.min}分 ⚽ ゴール！ ${name}！ ${h}-${a}`); sfx("cashout"); }
          else feed.unshift(`${e.min}分 ${name}のシュート…${["ポストに当たった！", "キーパーがセーブ！", "わずかに外れる！"][e.min % 3]}`);
        }
        if (m === 45) feed.unshift(`前半終了 ${h}-${a}`);
        setLive({ f, min: m, h, a, feed: feed.slice(0, 8), done: false });
      }
      feed.unshift(`試合終了！ ${H.name} ${r.gh}-${r.ga} ${A.name}`);
      setLive({ f, min: 90, h: r.gh, a: r.ga, feed: feed.slice(0, 8), done: true });
      const net = BigInt(r.payout) - BigInt(r.stake);
      setMsg({ text: `${r.gh}-${r.ga}：${net > 0n ? `的中 +${fmt(net, coin)}` : `ハズレ ${fmt(net, coin)}`} ${coin}`, tone: tone(r.stake, r.payout) });
      sfxResult(r.stake, r.payout);
      update(r.wallets, true);
    } catch (e) { setMsg({ text: (e as Error).message, tone: "lose" }); }
    setBusy(false);
  }

  const chosen = sel ? fx[sel.f] : null;
  return (
    <Shell betField={betField} msg={msg}
      controls={<>
        {chosen && sel ? <div className="readout">
          <div className="who">選んだ予想</div>
          <b>{sel.pick === "draw" ? "引き分け" : `${T(sel.pick === "home" ? chosen.home : chosen.away)?.name}の勝ち`}</b>
          <div className="num">オッズ {chosen.odds[sel.pick]} ・ 的中で {fmt(applyMultiplier(bet, chosen.odds[sel.pick]), coin)} {coin}</div>
        </div> : <div className="who">右の試合一覧からオッズをタップしてください。</div>}
        {live?.done && <button className="go alt" onClick={() => { setLive(null); void load(); }}>次の試合へ</button>}
      </>}
      action={<button className="go" onClick={kickoff} disabled={busy || !sel || !!live}>キックオフ</button>}
      stage={live ? (
        <div className="match">
          <div className="score">
            <span className="team"><Badge t={T(live.f.home)} />{T(live.f.home)?.name}</span>
            <b className="num">{live.h} - {live.a}</b>
            <span className="team r">{T(live.f.away)?.name}<Badge t={T(live.f.away)} /></span>
          </div>
          <div className="clock"><div className="clock-bar" style={{ width: `${(live.min / 90) * 100}%` }} /><span className="num">{live.min}'</span></div>
          <div className="pitch" aria-hidden><div className="ballmove" style={{ left: `${10 + ((live.min * 37) % 80)}%`, top: `${20 + ((live.min * 53) % 60)}%` }} /></div>
          <ul className="feed">{live.feed.map((l, i) => <li key={`${live.min}-${i}`} className={l.includes("ゴール") ? "goal" : ""}>{l}</li>)}</ul>
        </div>
      ) : (
        <div className="fixtures">
          <div className="fx-head"><span>試合</span><span>1（ホーム）</span><span>X（引分）</span><span>2（アウェー）</span></div>
          {fx.map((f, i) => (
            <div key={i} className="fx-row">
              <span className="fx-teams"><span><Badge t={T(f.home)} />{T(f.home)?.name}</span><span><Badge t={T(f.away)} />{T(f.away)?.name}</span></span>
              {(["home", "draw", "away"] as Pick[]).map((p) => (
                <button key={p} className={`odd num ${sel?.f === i && sel.pick === p ? "on" : ""}`} onClick={() => { sfx("tick"); setSel({ f: i, pick: p }); }}>{f.odds[p].toFixed(2)}</button>
              ))}
            </div>
          ))}
          <button className="link" onClick={() => void load()}>別の試合を表示</button>
        </div>
      )}
    />
  );
}
