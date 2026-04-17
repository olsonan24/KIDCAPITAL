/**
 * KidCapital brand logo — built in pure SVG.
 * A chunky coin face with a crown spark, a winking "$" smile, and
 * confident rounded letterforms. Works from 24px to 200px+.
 *
 * <KidCapitalLogo size={40} />            // icon only
 * <KidCapitalLogo size={40} withWordmark /> // icon + "KidCapital" text
 */
export function KidCapitalLogo({ size = 40, withWordmark = false, className = "" }) {
  const id = `kc-grad-${Math.random().toString(36).slice(2, 7)}`;
  const ringId = `kc-ring-${Math.random().toString(36).slice(2, 7)}`;
  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="KidCapital"
        className="flex-shrink-0"
      >
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#FACC15" />
            <stop offset="0.55" stopColor="#F59E0B" />
            <stop offset="1" stopColor="#D97706" />
          </linearGradient>
          <linearGradient id={ringId} x1="0" y1="0" x2="0" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#0F172A" />
            <stop offset="1" stopColor="#1E293B" />
          </linearGradient>
        </defs>
        {/* Coin body */}
        <circle cx="32" cy="34" r="26" fill={`url(#${id})`} stroke={`url(#${ringId})`} strokeWidth="3" />
        {/* Inner dashed ring (coin edge) */}
        <circle
          cx="32"
          cy="34"
          r="21"
          fill="none"
          stroke="#0F172A"
          strokeOpacity="0.25"
          strokeWidth="1.5"
          strokeDasharray="2 3"
        />
        {/* Dollar "K" — custom glyph */}
        <path
          d="M23 24 L23 44 M23 34 L34 24 M23 34 L34 44"
          stroke="#0F172A"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M41 22 L41 46"
          stroke="#0F172A"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        {/* Crown spark */}
        <path
          d="M14 12 L20 6 L26 12 L33 4 L40 12 L46 6 L52 12"
          stroke="#0F172A"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <circle cx="20" cy="6" r="2.2" fill="#FB7185" />
        <circle cx="33" cy="4" r="2.4" fill="#38BDF8" />
        <circle cx="46" cy="6" r="2.2" fill="#FACC15" stroke="#0F172A" strokeWidth="1" />
        {/* Wink eye */}
        <circle cx="47" cy="32" r="1.8" fill="#0F172A" />
        {/* Smile */}
        <path
          d="M24 48 Q32 54 40 48"
          stroke="#0F172A"
          strokeWidth="2.2"
          strokeLinecap="round"
          fill="none"
        />
        {/* Shine */}
        <ellipse cx="22" cy="22" rx="5" ry="2.5" fill="#FEF3C7" opacity="0.7" transform="rotate(-25 22 22)" />
      </svg>
      {withWordmark && (
        <span className="font-play text-2xl font-black tracking-tight text-slate-900">
          KidCapital
        </span>
      )}
    </div>
  );
}

export default KidCapitalLogo;
