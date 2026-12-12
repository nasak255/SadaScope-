/**
 * شعار SadaScope — حلقة عدسة استشراف مع نقطة اهتمام.
 */
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="شعار SadaScope">
      <defs>
        <linearGradient id="sadaRing" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <radialGradient id="sadaCore" cx="50%" cy="50%" r="60%">
          <stop offset="0%" stopColor="#34d399" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#064e3b" stopOpacity="0.05" />
        </radialGradient>
      </defs>
      <circle cx="31" cy="33" r="19" fill="url(#sadaCore)" stroke="url(#sadaRing)" strokeWidth="3.4" />
      <circle cx="31" cy="33" r="9.2" fill="none" stroke="#6ee7b7" strokeWidth="2" opacity="0.75" />
      <circle cx="31" cy="33" r="2.8" fill="#a7f3d0" />
      <line x1="30" y1="33" x2="49.5" y2="15" stroke="#34d399" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="50" cy="14.5" r="3.6" fill="#fbbf24" />
      <path d="M13 46.5 20 39.5" stroke="#34d399" strokeWidth="3" strokeLinecap="round" opacity="0.55" />
    </svg>
  );
}

export function Brand({ subtitle = 'استشراف المحتوى' }: { subtitle?: string }) {
  return (
    <div className="brand">
      <div className="brand-mark">
        <LogoMark size={30} />
      </div>
      <div className="brand-name">
        <b>
          Sada<span style={{ color: 'var(--brand)' }}>Scope</span>
        </b>
        <span>{subtitle}</span>
      </div>
    </div>
  );
}
