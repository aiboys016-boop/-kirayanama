/* Kirayanama brand mark — inline SVG so it ships with the bundle.
   Deep-blue rounded tile, a white pahadi roof line (house = PG) and a
   marigold door (the ₹ comes in here). Calm, ownable, prints well.
   LogoMark     → the tile (sidebar, app icon, splash)
   LogoMono     → flat glyph in currentColor
   LogoWordmark → mark + "Kirayanama" lockup */

const BLUE = '#1d4e89';
const GOLD = '#e9a23b';

function Glyph({ line = '#ffffff', door = GOLD }) {
  return (
    <g>
      {/* roof */}
      <path d="M14 31 L32 16 L50 31" stroke={line} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      {/* walls */}
      <path d="M19.5 29.5 V47 H44.5 V29.5" stroke={line} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      {/* door */}
      <rect x="28" y="35" width="8" height="12" rx="2" fill={door} />
    </g>
  );
}

export function LogoMark({ size = 40, className = '', ...rest }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-label="Kirayanama" role="img" {...rest}>
      <rect width="64" height="64" rx="16" fill={BLUE} />
      <Glyph />
    </svg>
  );
}

export function LogoMono({ size = 40, className = '', ...rest }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-label="Kirayanama" role="img" {...rest}>
      <Glyph line="currentColor" />
    </svg>
  );
}

export function LogoWordmark({ height = 40, showTagline = true, className = '', ...rest }) {
  const vw = showTagline ? 300 : 236;
  return (
    <svg width={height * (vw / 64)} height={height} viewBox={`0 0 ${vw} 64`} fill="none" className={className} aria-label="Kirayanama" role="img" {...rest}>
      <rect width="64" height="64" rx="16" fill={BLUE} />
      <Glyph />
      <text x="78" y={showTagline ? 36 : 42} fontFamily="Inter, system-ui, sans-serif" fontWeight="800" fontSize="27" letterSpacing="-0.8" fill="#14345c">
        Kirayanama
      </text>
      {showTagline && (
        <text x="79" y="53" fontFamily="Inter, system-ui, sans-serif" fontWeight="600" fontSize="9.5" letterSpacing="1.4" fill="#6b7280">
          PG KA POORA HISAAB
        </text>
      )}
    </svg>
  );
}

export default LogoMark;
