/** Flat brand illustration: skyline, brownstones, a columned museum and a subway entrance. Decorative only. */
export default function HeroArt() {
  return (
    <svg className="hero-art" viewBox="0 0 760 200" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
      {/* skyline */}
      <g fill="#f2b705">
        <rect x="40" y="40" width="40" height="160" />
        <rect x="88" y="70" width="30" height="130" />
        <polygon points="130,200 130,30 146,10 162,30 162,200" />
        <rect x="170" y="60" width="36" height="140" />
        <rect x="600" y="50" width="40" height="150" />
        <rect x="648" y="80" width="30" height="120" />
        <rect x="690" y="30" width="44" height="170" />
        <rect x="709" y="10" width="6" height="22" />
      </g>
      {/* brownstones */}
      <g>
        <rect x="210" y="96" width="70" height="104" fill="#ff6319" />
        <rect x="280" y="104" width="64" height="96" fill="#e0520f" />
        {[222, 250, 292, 318].map((x) =>
          [112, 140].map((y) => <rect key={`${x}-${y}`} x={x} y={y} width="14" height="20" fill="#fff6cf" />),
        )}
        <rect x="210" y="92" width="70" height="6" fill="#1b1f3b" />
        <rect x="280" y="100" width="64" height="6" fill="#1b1f3b" />
        <polygon points="236,200 246,172 262,172 272,200" fill="#1b1f3b" />
      </g>
      {/* museum */}
      <g>
        <polygon points="360,86 470,50 580,86" fill="#1b1f3b" />
        <rect x="364" y="86" width="212" height="12" fill="#1b1f3b" />
        {[378, 412, 446, 480, 514, 548].map((x) => (
          <rect key={x} x={x} y="100" width="16" height="72" fill="#ffffff" />
        ))}
        <rect x="364" y="172" width="212" height="8" fill="#1b1f3b" />
        <rect x="354" y="180" width="232" height="8" fill="#1b1f3b" />
        <rect x="344" y="188" width="252" height="12" fill="#1b1f3b" />
        <circle cx="470" cy="72" r="7" fill="#fccc0a" />
      </g>
      {/* subway entrance with globe lamps */}
      <g>
        <rect x="596" y="150" width="4" height="50" fill="#1b1f3b" />
        <rect x="664" y="150" width="4" height="50" fill="#1b1f3b" />
        <rect x="596" y="176" width="72" height="4" fill="#1b1f3b" />
        <circle cx="598" cy="144" r="9" fill="#00933c" stroke="#1b1f3b" strokeWidth="2" />
        <circle cx="666" cy="144" r="9" fill="#00933c" stroke="#1b1f3b" strokeWidth="2" />
      </g>
      <rect x="0" y="196" width="760" height="4" fill="#1b1f3b" />
    </svg>
  );
}
