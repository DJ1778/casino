// 新しいスロットの絵柄（すべてオリジナルの SVG）
import type { ReactNode } from "react";

const Rice = () => <rect x="7" y="22" width="26" height="12" rx="6" fill="#fbf7ee" stroke="#e7dcc4" strokeWidth="1" />;

/* ---------- Sushi Cluster ---------- */
export const SUSHI_NAMES: Record<string, string> = { M: "大トロ", S: "サーモン", E: "えび", T: "玉子", K: "かっぱ巻き", I: "いくら", W: "わさび", C: "招き猫（スキャッター）" };
export function SushiSym({ s }: { s: string }) {
  let body: ReactNode = null;
  switch (s) {
    case "M": body = <><Rice /><path d="M5 22c2-9 26-11 30-2-2 4-28 6-30 2z" fill="#e8506a" /><path d="M10 18l6 3M17 16l6 3M24 15l6 3" stroke="#ffc2cc" strokeWidth="1.4" strokeLinecap="round" /></>; break;
    case "S": body = <><Rice /><path d="M5 22c2-9 26-11 30-2-2 4-28 6-30 2z" fill="#ff8a3d" /><path d="M11 21l5-6M18 21l5-6M25 21l5-6" stroke="#fff1e0" strokeWidth="1.6" strokeLinecap="round" /></>; break;
    case "E": body = <><Rice /><path d="M6 22c3-7 20-9 26-4l4-4 1 7-6 2c-6 3-21 3-25-1z" fill="#ff6b3d" /><path d="M12 19v4M17 18v4M22 18v4" stroke="#ffd2b8" strokeWidth="1.3" /></>; break;
    case "T": body = <><Rice /><rect x="6" y="12" width="28" height="11" rx="3" fill="#ffd84d" stroke="#e8b72a" /><rect x="17" y="11" width="6" height="24" fill="#1d2b22" /></>; break;
    case "K": body = <><circle cx="20" cy="21" r="14" fill="#1d2b22" /><circle cx="20" cy="21" r="11" fill="#fbf7ee" /><circle cx="20" cy="21" r="4.5" fill="#5fbf4a" /></>; break;
    case "I": body = <><rect x="6" y="14" width="28" height="20" rx="6" fill="#1d2b22" /><ellipse cx="20" cy="15" rx="13" ry="5" fill="#fbf7ee" />{[[13, 14], [18, 12], [23, 14], [28, 13], [16, 17], [21, 16], [26, 17]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.6" fill="#ff7a1a" stroke="#ffb36b" strokeWidth=".6" />)}</>; break;
    case "W": body = <><path d="M10 32c-2-8 4-18 10-22 6 4 12 14 10 22-5 3-15 3-20 0z" fill="#7fcf5a" /><path d="M15 28c2-6 5-10 5-14M25 28c-2-6-5-10-5-14" stroke="#4d9a35" strokeWidth="1.4" fill="none" /></>; break;
    case "C": body = <><circle cx="20" cy="22" r="13" fill="#fff" stroke="#e7e1d6" /><path d="M9 13l3 6M31 13l-3 6" stroke="#fff" strokeWidth="5" strokeLinecap="round" /><path d="M9 12l3 6M31 12l-3 6" stroke="#f3a0a8" strokeWidth="2" strokeLinecap="round" /><path d="M15 22q2-2 4 0M21 22q2-2 4 0" stroke="#333" strokeWidth="1.4" fill="none" /><path d="M18 26q2 2 4 0" stroke="#333" strokeWidth="1.2" fill="none" /><rect x="10" y="29" width="20" height="4" rx="2" fill="#d6283a" /><circle cx="20" cy="33" r="2.4" fill="#ffd34d" /><path d="M31 18c3-2 5-6 3-9" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" /></>; break;
  }
  return <svg viewBox="0 0 40 40" className="art" aria-label={SUSHI_NAMES[s]}>{body}</svg>;
}

/* ---------- Deep Sea Haul ---------- */
export const SEA_NAMES: Record<string, string> = { O: "タコ", B: "ボート", R: "いかり", F: "魚（賞金付き）", A: "A", K: "K", Q: "Q", J: "J", T: "10", X: "宝箱（スキャッター）", D: "ダイバー（ワイルド）" };
export function SeaSym({ s, v }: { s: string; v?: number }) {
  let body: ReactNode = null;
  switch (s) {
    case "O": body = <><path d="M8 24c0-12 24-12 24 0" fill="#b05ad6" /><path d="M9 24c-2 6-4 8-2 10M15 25c-1 5-1 8 1 10M20 25v10M25 25c1 5 1 8-1 10M31 24c2 6 4 8 2 10" stroke="#b05ad6" strokeWidth="3.2" strokeLinecap="round" fill="none" /><circle cx="16" cy="19" r="2.5" fill="#fff" /><circle cx="24" cy="19" r="2.5" fill="#fff" /><circle cx="16.5" cy="19.5" r="1.2" fill="#222" /><circle cx="24.5" cy="19.5" r="1.2" fill="#222" /></>; break;
    case "B": body = <><path d="M5 25h30l-5 8H10z" fill="#e24b3b" /><rect x="18" y="8" width="2" height="17" fill="#7a4a24" /><path d="M20 9l10 13H20z" fill="#fff" /><path d="M18 11l-9 12h9z" fill="#ffe7a8" /></>; break;
    case "R": body = <><circle cx="20" cy="9" r="3.5" fill="none" stroke="#9fb3c8" strokeWidth="2.4" /><path d="M20 12v20M13 17h14" stroke="#9fb3c8" strokeWidth="3" strokeLinecap="round" /><path d="M8 25c2 8 22 8 24 0" stroke="#9fb3c8" strokeWidth="3" fill="none" strokeLinecap="round" /></>; break;
    case "F": body = <><path d="M6 20c6-9 18-9 24 0-6 9-18 9-24 0z" fill="#3fa9f5" /><path d="M30 20l6-6v12z" fill="#2f86c8" /><circle cx="12" cy="18" r="1.8" fill="#fff" /><circle cx="12.3" cy="18.2" r=".9" fill="#123" /><path d="M17 15q3 5 0 10M22 15q3 5 0 10" stroke="#9fd8ff" strokeWidth="1.2" fill="none" /></>; break;
    case "X": body = <><rect x="6" y="15" width="28" height="18" rx="2" fill="#8a5a2b" /><path d="M6 15c0-8 28-8 28 0z" fill="#a8743c" /><rect x="6" y="20" width="28" height="3" fill="#f2b84b" /><rect x="17" y="18" width="6" height="8" rx="1" fill="#f2b84b" /><circle cx="12" cy="13" r="1.6" fill="#fff6c4" /><circle cx="27" cy="12" r="1.2" fill="#fff6c4" /></>; break;
    case "D": body = <><circle cx="20" cy="18" r="12" fill="#f2b84b" stroke="#a7731c" strokeWidth="2" /><circle cx="20" cy="18" r="7" fill="#7fd3ff" stroke="#a7731c" strokeWidth="1.5" /><circle cx="20" cy="18" r="3" fill="#f1c7a5" /><rect x="11" y="30" width="18" height="6" rx="3" fill="#2f5f8a" /></>; break;
    default: body = <text x="20" y="28" textAnchor="middle" fontSize="22" fontWeight="800" fontFamily="var(--display)" fill={{ A: "#ff6b6b", K: "#3fd0a0", Q: "#ffb84d", J: "#6bb6ff", T: "#d58bff" }[s] ?? "#fff"} stroke="#0b2440" strokeWidth="1.2">{SEA_NAMES[s]}</text>;
  }
  return (
    <span className="art-wrap">
      <svg viewBox="0 0 40 40" className="art" aria-label={SEA_NAMES[s]}>{body}</svg>
      {s === "F" && v ? <b className="fishval num">{v}×</b> : null}
      {s === "D" && <small className="tag">WILD</small>}
      {s === "X" && <small className="tag">SCATTER</small>}
    </span>
  );
}

/* ---------- Cyber Heist ---------- */
export const HEIST_NAMES: Record<string, string> = { V: "金庫", G: "宝石", C: "札束", K: "カードキー", a: "▲", b: "●", c: "■", d: "◆", W: "ワイルド", S: "アラーム（スキャッター）" };
export function HeistSym({ s, m, sticky }: { s: string; m?: number; sticky?: boolean }) {
  let body: ReactNode = null;
  switch (s) {
    case "V": body = <><circle cx="20" cy="20" r="14" fill="#1b2340" stroke="#59f0ff" strokeWidth="2.4" /><circle cx="20" cy="20" r="6" fill="none" stroke="#59f0ff" strokeWidth="2" />{[0, 60, 120, 180, 240, 300].map((a) => <path key={a} d="M20 8v4" stroke="#59f0ff" strokeWidth="2" transform={`rotate(${a} 20 20)`} />)}</>; break;
    case "G": body = <><path d="M20 34L6 16l6-7h16l6 7z" fill="#ff4fd8" fillOpacity=".25" stroke="#ff4fd8" strokeWidth="2.2" strokeLinejoin="round" /><path d="M6 16h28M14 9l-2 7 8 18 8-18-2-7" stroke="#ff4fd8" strokeWidth="1.4" fill="none" /></>; break;
    case "C": body = <><rect x="6" y="12" width="28" height="16" rx="2" fill="#7dffb0" fillOpacity=".2" stroke="#7dffb0" strokeWidth="2" /><rect x="9" y="16" width="28" height="16" rx="2" fill="#0d1a2a" stroke="#7dffb0" strokeWidth="2" /><text x="23" y="28" textAnchor="middle" fontSize="11" fontWeight="800" fill="#7dffb0">$</text></>; break;
    case "K": body = <><rect x="8" y="9" width="24" height="22" rx="3" fill="#ffe14d" fillOpacity=".18" stroke="#ffe14d" strokeWidth="2" /><rect x="12" y="13" width="7" height="6" rx="1" fill="#ffe14d" /><path d="M12 24h16M12 27h10" stroke="#ffe14d" strokeWidth="1.6" /></>; break;
    case "a": body = <path d="M20 8l13 23H7z" fill="none" stroke="#59f0ff" strokeWidth="3" strokeLinejoin="round" />; break;
    case "b": body = <circle cx="20" cy="20" r="11" fill="none" stroke="#ff7a59" strokeWidth="3" />; break;
    case "c": body = <rect x="9" y="9" width="22" height="22" rx="3" fill="none" stroke="#a07bff" strokeWidth="3" />; break;
    case "d": body = <path d="M20 7l13 13-13 13L7 20z" fill="none" stroke="#7dffb0" strokeWidth="3" strokeLinejoin="round" />; break;
    case "S": body = <><path d="M10 30c0-12 20-12 20 0z" fill="#ff3b5c" /><rect x="7" y="30" width="26" height="4" rx="1" fill="#59f0ff" /><path d="M20 8v4M8 13l3 3M32 13l-3 3" stroke="#ff3b5c" strokeWidth="2.4" strokeLinecap="round" /></>; break;
    case "W": body = <text x="20" y="25" textAnchor="middle" fontSize="12" fontWeight="900" fontFamily="var(--display)" fill="#fff" stroke="#ff4fd8" strokeWidth=".6">WILD</text>; break;
  }
  return (
    <span className={`art-wrap ${s === "W" ? "neon-wild" : ""} ${sticky ? "sticky" : ""}`}>
      <svg viewBox="0 0 40 40" className="art" aria-label={HEIST_NAMES[s]}>{body}</svg>
      {s === "W" && m ? <b className="wildm num">×{m}</b> : null}
      {s === "S" && <small className="tag">SCATTER</small>}
    </span>
  );
}

/* ---------- ロビーのサムネイル ---------- */
export function TileArt({ id }: { id: string }) {
  if (id === "sushi-cluster") return (
    <div className="tile-art t-sushi">
      <div className="tile-row">{["M", "S", "E", "T"].map((s) => <span key={s}><SushiSym s={s} /></span>)}</div>
      <div className="tile-hero"><SushiSym s="C" /></div>
      <div className="tile-title"><span>SUSHI</span><em>CLUSTER</em><small>OCHINKO ORIGINALS</small></div>
    </div>
  );
  if (id === "deep-sea-haul") return (
    <div className="tile-art t-sea">
      <div className="tile-row">{["F", "O", "B", "X"].map((s) => <span key={s}><SeaSym s={s} /></span>)}</div>
      <div className="tile-hero"><SeaSym s="D" /></div>
      <div className="tile-title"><span>DEEP SEA</span><em>HAUL</em><small>OCHINKO ORIGINALS</small></div>
    </div>
  );
  if (id === "cyber-heist") return (
    <div className="tile-art t-heist">
      <div className="tile-row">{["G", "C", "K", "S"].map((s) => <span key={s}><HeistSym s={s} /></span>)}</div>
      <div className="tile-hero"><HeistSym s="V" /></div>
      <div className="tile-title"><span>CYBER</span><em>HEIST</em><small>OCHINKO ORIGINALS</small></div>
    </div>
  );
  return null;
}

/* ---------- Lucky Dragon ---------- */
export const DRAGON_NAMES: Record<string, string> = { D: "龍", I: "金塊", L: "ちょうちん", F: "扇", A: "A", K: "K", Q: "Q", J: "J", W: "ワイルド", O: "金貨" };
export function DragonSym({ s, v, jp }: { s: string; v?: number; jp?: string }) {
  let body: ReactNode = null;
  switch (s) {
    case "D": body = <><path d="M8 26c0-10 8-17 17-15 6 1 9 6 8 11l-6-2-3 6c-5 2-11 3-16 0z" fill="#2fbf71" stroke="#0f6b3d" strokeWidth="1.5" /><circle cx="25" cy="16" r="2" fill="#ffe14d" /><path d="M26 11l4-5M22 10l1-6" stroke="#ff6b3d" strokeWidth="2" strokeLinecap="round" /><path d="M10 26l-3 5M16 28l-1 5" stroke="#0f6b3d" strokeWidth="2" strokeLinecap="round" /></>; break;
    case "I": body = <><path d="M6 26c2 6 26 6 28 0l-4-8c-3 3-17 3-20 0z" fill="#ffcf3d" stroke="#b07d10" strokeWidth="1.5" /><ellipse cx="20" cy="19" rx="7" ry="4" fill="#ffe27a" stroke="#b07d10" /></>; break;
    case "L": body = <><rect x="17" y="5" width="6" height="4" rx="1" fill="#ffcf3d" /><ellipse cx="20" cy="20" rx="11" ry="12" fill="#e2333f" /><path d="M14 10c-3 6-3 14 0 20M26 10c3 6 3 14 0 20M20 8v24" stroke="#ff8a8a" strokeWidth="1.2" fill="none" /><rect x="17" y="31" width="6" height="3" fill="#ffcf3d" /><path d="M20 34v4" stroke="#ffcf3d" strokeWidth="1.5" /></>; break;
    case "F": body = <><path d="M20 32L5 14a20 20 0 0 1 30 0z" fill="#ff7aa8" stroke="#c23a6e" strokeWidth="1.5" /><path d="M20 32L11 9M20 32L20 6M20 32L29 9" stroke="#c23a6e" strokeWidth="1" /><circle cx="20" cy="32" r="2" fill="#ffcf3d" /></>; break;
    case "W": body = <><circle cx="20" cy="20" r="15" fill="#3fbf8a" stroke="#ffe14d" strokeWidth="2" /><circle cx="20" cy="20" r="5" fill="#1d6b4a" /><text x="20" y="35" textAnchor="middle" fontSize="7" fontWeight="900" fill="#fff">WILD</text></>; break;
    case "O": body = <><circle cx="20" cy="20" r="16" fill="#ffcf3d" stroke="#b07d10" strokeWidth="2" /><circle cx="20" cy="20" r="12" fill="none" stroke="#fff3b0" strokeWidth="1" /><rect x="16" y="16" width="8" height="8" fill="none" stroke="#b07d10" strokeWidth="1.6" /></>; break;
    default: body = <text x="20" y="28" textAnchor="middle" fontSize="22" fontWeight="800" fontFamily="var(--display)" fill={{ A: "#ffcf3d", K: "#ff6b6b", Q: "#7fd3ff", J: "#7dffb0" }[s] ?? "#fff"} stroke="#3a0a0a" strokeWidth="1.2">{s}</text>;
  }
  return (
    <span className="art-wrap">
      <svg viewBox="0 0 40 40" className="art" aria-label={DRAGON_NAMES[s]}>{body}</svg>
      {s === "O" && (jp ? <b className={`coinv jp-${jp}`}>{jp}</b> : v ? <b className="coinv num">{v}×</b> : null)}
    </span>
  );
}

/* ---------- Sun Temple Megaways ---------- */
export const TEMPLE_NAMES: Record<string, string> = { R: "ルビー", S: "太陽の円盤", E: "神殿の目", A: "A", K: "K", Q: "Q", J: "J", T: "10", W: "ワイルド", X: "ピラミッド（スキャッター）" };
export function TempleSym({ s }: { s: string }) {
  let body: ReactNode = null;
  switch (s) {
    case "R": body = <><path d="M20 35L6 17l5-8h18l5 8z" fill="#e2333f" stroke="#ffcf3d" strokeWidth="1.6" strokeLinejoin="round" /><path d="M6 17h28M11 9l9 26 9-26" stroke="#ff8a8a" strokeWidth="1" fill="none" /></>; break;
    case "S": body = <><circle cx="20" cy="20" r="9" fill="#ffcf3d" stroke="#b07d10" strokeWidth="1.5" />{Array.from({ length: 12 }, (_, i) => <path key={i} d="M20 5v5" stroke="#ffcf3d" strokeWidth="2" strokeLinecap="round" transform={`rotate(${i * 30} 20 20)`} />)}</>; break;
    case "E": body = <><path d="M5 20c7-10 23-10 30 0-7 10-23 10-30 0z" fill="#fff6e0" stroke="#1d3b8a" strokeWidth="2" /><circle cx="20" cy="20" r="5" fill="#1d3b8a" /><path d="M14 27l-3 8M22 26l2 6" stroke="#1d3b8a" strokeWidth="2" strokeLinecap="round" /></>; break;
    case "W": body = <><rect x="6" y="8" width="28" height="24" rx="4" fill="#ffcf3d" stroke="#b07d10" strokeWidth="2" /><text x="20" y="25" textAnchor="middle" fontSize="10" fontWeight="900" fill="#5a2a00">WILD</text></>; break;
    case "X": body = <><path d="M20 6L35 33H5z" fill="#e8c47a" stroke="#8a6420" strokeWidth="1.5" /><path d="M20 6L27 33" stroke="#8a6420" strokeWidth="1" /><circle cx="31" cy="9" r="4" fill="#ff8a3d" /></>; break;
    default: body = <text x="20" y="28" textAnchor="middle" fontSize="22" fontWeight="800" fontFamily="var(--display)" fill={{ A: "#7fd3ff", K: "#7dffb0", Q: "#ffb84d", J: "#ff8aa8", T: "#d8c6ff" }[s] ?? "#fff"} stroke="#2a1a05" strokeWidth="1.2">{TEMPLE_NAMES[s]}</text>;
  }
  return (
    <span className="art-wrap">
      <svg viewBox="0 0 40 40" className="art" aria-label={TEMPLE_NAMES[s]}>{body}</svg>
      {s === "X" && <small className="tag">SCATTER</small>}
    </span>
  );
}

export function TileArt2({ id }: { id: string }) {
  if (id === "lucky-dragon") return (
    <div className="tile-art t-dragon">
      <div className="tile-row">{["I", "L", "F", "O"].map((s) => <span key={s}><DragonSym s={s} /></span>)}</div>
      <div className="tile-hero"><DragonSym s="D" /></div>
      <div className="tile-title"><span>LUCKY</span><em>DRAGON</em><small>HOLD &amp; WIN</small></div>
    </div>
  );
  return (
    <div className="tile-art t-temple">
      <div className="tile-row">{["R", "E", "W", "X"].map((s) => <span key={s}><TempleSym s={s} /></span>)}</div>
      <div className="tile-hero"><TempleSym s="S" /></div>
      <div className="tile-title"><span>SUN TEMPLE</span><em>MEGAWAYS</em><small>OCHINKO ORIGINALS</small></div>
    </div>
  );
}
