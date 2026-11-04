/** テーブルの奥に立つディーラー（オリジナルのイラスト）。dealing のあいだ腕が動く */
export default function Dealer({ line, dealing, name = "ディーラー" }: { line: string; dealing: boolean; name?: string }) {
  return (
    <div className="dealer">
      <svg viewBox="0 0 200 120" className={`dealer-svg ${dealing ? "dealing" : ""}`} aria-hidden>
        {/* 体 */}
        <path d="M40 120 C44 86 66 74 100 74 C134 74 156 86 160 120 Z" fill="var(--d-shirt)" />
        <path d="M62 120 C64 92 78 80 100 80 C122 80 136 92 138 120 Z" fill="var(--d-vest)" />
        <path d="M100 82 L92 120 L108 120 Z" fill="var(--d-shirt)" />
        <path d="M90 84 L100 90 L90 96 Z M110 84 L100 90 L110 96 Z" fill="var(--d-tie)" />
        <circle cx="100" cy="90" r="2.6" fill="var(--d-tie)" />
        {/* 首と顔 */}
        <rect x="92" y="60" width="16" height="18" rx="6" fill="var(--d-skin)" />
        <ellipse cx="100" cy="44" rx="21" ry="24" fill="var(--d-skin)" />
        <path d="M78 46 C76 20 92 14 102 16 C118 16 126 28 122 46 C118 34 108 28 96 30 C88 32 82 38 78 46 Z" fill="var(--d-hair)" />
        <ellipse cx="92" cy="47" rx="2.2" ry="2.6" fill="var(--d-hair)" />
        <ellipse cx="108" cy="47" rx="2.2" ry="2.6" fill="var(--d-hair)" />
        <path d="M94 57 Q100 61 106 57" stroke="var(--d-hair)" strokeWidth="2" fill="none" strokeLinecap="round" />
        {/* 左腕（山札を持つ） */}
        <path d="M58 100 C46 104 44 112 56 116 L84 114" stroke="var(--d-shirt)" strokeWidth="11" fill="none" strokeLinecap="round" />
        <rect x="74" y="106" width="18" height="12" rx="2" fill="var(--d-deck)" transform="rotate(-6 83 112)" />
        {/* 右腕（配る手） */}
        <g className="arm">
          <path d="M142 100 C156 104 158 112 146 116 L118 114" stroke="var(--d-shirt)" strokeWidth="11" fill="none" strokeLinecap="round" />
          <rect x="108" y="107" width="12" height="16" rx="2" fill="#fbfaf6" stroke="var(--d-deck)" strokeWidth="1.5" className="flying" />
        </g>
      </svg>
      <div className="bubble" aria-live="polite"><b>{name}</b>{line}</div>
    </div>
  );
}
