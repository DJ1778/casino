// 落ちてくる絵柄：国旗（簡略化したオリジナルの描画）、スキャッター（地球儀）、倍率ボム
export const FLAG_NAMES: Record<string, string> = {
  B: "日本", K: "アメリカ", E: "イギリス", T: "ブラジル", H: "フランス", Q: "ドイツ", R: "イタリア", C: "スウェーデン", D: "インド", S: "スキャッター（地球儀）", X: "倍率ボム",
};

function FlagArt({ s }: { s: string }) {
  switch (s) {
    case "B": return <><rect width="30" height="20" fill="#fff" /><circle cx="15" cy="10" r="6" fill="#bc002d" /></>;
    case "K": return <>
      <rect width="30" height="20" fill="#fff" />
      {[0, 2, 4, 6, 8, 10, 12].map((i) => <rect key={i} y={(i * 20) / 13} width="30" height={20 / 13} fill="#b22234" />)}
      <rect width="13" height={(20 / 13) * 7} fill="#3c3b6e" />
      {[0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((c) => <circle key={`${r}${c}`} cx={2 + c * 3} cy={2 + r * 3.3} r=".7" fill="#fff" />))}
    </>;
    case "E": return <>
      <rect width="30" height="20" fill="#012169" />
      <path d="M0 0L30 20M30 0L0 20" stroke="#fff" strokeWidth="4" />
      <path d="M0 0L30 20M30 0L0 20" stroke="#c8102e" strokeWidth="1.4" />
      <path d="M15 0V20M0 10H30" stroke="#fff" strokeWidth="6" />
      <path d="M15 0V20M0 10H30" stroke="#c8102e" strokeWidth="3.4" />
    </>;
    case "T": return <><rect width="30" height="20" fill="#009c3b" /><path d="M15 2.2L27.5 10 15 17.8 2.5 10Z" fill="#ffdf00" /><circle cx="15" cy="10" r="4.6" fill="#002776" /><path d="M10.7 9.2Q15 7.6 19.4 10.8" stroke="#fff" strokeWidth=".9" fill="none" /></>;
    case "H": return <><rect width="10" height="20" fill="#0055a4" /><rect x="10" width="10" height="20" fill="#fff" /><rect x="20" width="10" height="20" fill="#ef4135" /></>;
    case "Q": return <><rect width="30" height="6.7" fill="#111" /><rect y="6.6" width="30" height="6.8" fill="#dd0000" /><rect y="13.3" width="30" height="6.7" fill="#ffce00" /></>;
    case "R": return <><rect width="10" height="20" fill="#009246" /><rect x="10" width="10" height="20" fill="#fff" /><rect x="20" width="10" height="20" fill="#ce2b37" /></>;
    case "C": return <><rect width="30" height="20" fill="#006aa7" /><rect x="8.5" width="3.6" height="20" fill="#fecc00" /><rect y="8.2" width="30" height="3.6" fill="#fecc00" /></>;
    case "D": return <><rect width="30" height="6.7" fill="#ff9933" /><rect y="6.6" width="30" height="6.8" fill="#fff" /><rect y="13.3" width="30" height="6.7" fill="#138808" /><circle cx="15" cy="10" r="2.6" fill="none" stroke="#000080" strokeWidth=".7" /><circle cx="15" cy="10" r=".6" fill="#000080" /></>;
  }
  return null;
}

export function Globe({ size = "100%" }: { size?: string }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden>
      <defs>
        <radialGradient id="gl-sea" cx="35%" cy="30%" r="75%"><stop offset="0" stopColor="#7fd3ff" /><stop offset=".6" stopColor="#1f7fd6" /><stop offset="1" stopColor="#0b3f86" /></radialGradient>
      </defs>
      <circle cx="20" cy="20" r="17" fill="url(#gl-sea)" stroke="#ffd36a" strokeWidth="2.2" />
      <path d="M9 13c3-3 7-4 9-2s-1 4 1 6-3 4-5 3-4-2-5-4 0-2 0-3zM22 9c3 0 6 1 8 4s0 4-2 4-3-1-4 1 1 4-1 6-4 1-4-2 2-4 0-6 1-7 3-7zM24 26c2-1 5 0 5 2s-2 4-4 4-3-1-3-3 1-2 2-3z" fill="#5fd27a" />
      <ellipse cx="20" cy="20" rx="17" ry="6" fill="none" stroke="rgba(255,255,255,.35)" strokeWidth=".6" />
      <ellipse cx="20" cy="20" rx="7" ry="17" fill="none" stroke="rgba(255,255,255,.35)" strokeWidth=".6" />
      <ellipse cx="14" cy="12" rx="5" ry="3" fill="rgba(255,255,255,.35)" transform="rotate(-30 14 12)" />
    </svg>
  );
}

export default function Symbol({ s, m }: { s: string; m?: number }) {
  if (s === "S") return <div className="sym sym-globe"><Globe /><small>SCATTER</small></div>;
  if (s === "X") return <div className="sym sym-bomb"><span className="num">×{m}</span></div>;
  return (
    <div className="sym sym-flag" title={FLAG_NAMES[s]}>
      <svg viewBox="0 0 30 20" preserveAspectRatio="none" aria-label={FLAG_NAMES[s]}><FlagArt s={s} /></svg>
    </div>
  );
}
