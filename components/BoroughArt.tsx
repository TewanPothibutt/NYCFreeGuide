/** Simple flat header art per borough (decorative). */
export default function BoroughArt({ borough }: { borough: string }) {
  const ink = "#1b1f3b", orange = "#ff6319", white = "#ffffff", dark = "#f2b705";
  const common = { viewBox: "0 0 800 200", preserveAspectRatio: "xMaxYMax meet" as const, "aria-hidden": true };
  switch (borough) {
    case "Brooklyn":
      return (
        <svg {...common}>
          <path d="M380 200 V70 H420 V200 M640 200 V70 H680 V200" fill={ink} />
          <path d="M380 70 L400 40 L420 70 M640 70 L660 40 L680 70" fill={ink} />
          <path d="M300 150 Q400 60 400 60 Q530 150 660 60 Q720 110 800 150" stroke={ink} strokeWidth="4" fill="none" />
          <rect x="300" y="150" width="500" height="10" fill={ink} />
          <rect x="560" y="120" width="60" height="80" fill={orange} /><rect x="620" y="130" width="60" height="70" fill="#e0520f" />
        </svg>
      );
    case "Queens":
      return (
        <svg {...common}>
          <circle cx="620" cy="90" r="60" fill="none" stroke={ink} strokeWidth="6" />
          <ellipse cx="620" cy="90" rx="60" ry="22" fill="none" stroke={ink} strokeWidth="4" />
          <ellipse cx="620" cy="90" rx="24" ry="60" fill="none" stroke={ink} strokeWidth="4" />
          <rect x="612" y="150" width="16" height="50" fill={ink} />
          <rect x="300" y="120" width="500" height="10" fill={ink} />
          {[330, 420, 510, 720].map((x) => <rect key={x} x={x} y="130" width="10" height="70" fill={ink} />)}
          <rect x="360" y="96" width="120" height="24" rx="6" fill="#b933ad" />
          <circle cx="470" cy="108" r="7" fill={white} />
        </svg>
      );
    case "Bronx":
      return (
        <svg {...common}>
          {[360, 460, 560, 660].map((x, i) => (
            <g key={x}>
              <rect x={x} y={60 + (i % 2) * 20} width="90" height={140 - (i % 2) * 20} fill={i % 2 ? orange : dark} />
              <rect x={x} y={60 + (i % 2) * 20} width="90" height="8" fill={ink} />
              {[0, 1, 2].map((r) => <rect key={r} x={x + 14} y={84 + (i % 2) * 20 + r * 30} width="62" height="12" fill={white} />)}
            </g>
          ))}
          <rect x="300" y="40" width="500" height="10" fill={ink} />
          <rect x="420" y="18" width="140" height="22" rx="6" fill="#00933c" />
        </svg>
      );
    case "Staten Island":
      return (
        <svg {...common}>
          <path d="M300 170 Q500 150 800 175 V200 H300 Z" fill="#0039a6" />
          <path d="M600 110 Q700 60 800 100 V160 H600 Z" fill="#6cbe45" />
          <rect x="400" y="130" width="170" height="30" rx="8" fill={orange} />
          <rect x="430" y="112" width="110" height="20" fill={orange} />
          {[440, 470, 500].map((x) => <rect key={x} x={x} y="117" width="18" height="10" fill={white} />)}
          <rect x="400" y="158" width="170" height="6" fill={ink} />
        </svg>
      );
    default: // Manhattan
      return (
        <svg {...common}>
          {[340, 390, 470, 560, 650, 720].map((x, i) => (
            <rect key={x} x={x} y={40 + (i * 23) % 70} width={i % 2 ? 60 : 44} height={160} fill={i % 3 === 0 ? ink : dark} />
          ))}
          <polygon points="470,40 492,10 514,40" fill={ink} />
          <rect x="600" y="80" width="30" height="36" fill={orange} /><rect x="598" y="116" width="34" height="4" fill={ink} />
          <rect x="300" y="186" width="500" height="14" fill={ink} />
          <rect x="380" y="170" width="44" height="16" rx="4" fill={dark} stroke={ink} strokeWidth="2" />
        </svg>
      );
  }
}
