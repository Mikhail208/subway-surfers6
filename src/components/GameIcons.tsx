export function TitleEmblem() {
  return (
    <svg
      viewBox="0 0 540 165"
      className="w-[340px] sm:w-[440px] lg:w-[500px] h-auto select-none drop-shadow-[0_10px_20px_rgba(15,23,42,0.34)]"
      role="img"
      aria-label="Рельсовый Рывок"
    >
      {/* Back transit sign plate */}
      <g transform="rotate(-2.5 270 82)">
        <rect
          x="16"
          y="18"
          width="508"
          height="126"
          rx="16"
          fill="#1b2638"
          stroke="#f7f2e8"
          strokeWidth="5"
        />
        {/* Amber hazard accent bar */}
        <path
          d="M28 118 H512 L506 134 H34 Z"
          fill="#f5b31a"
        />
        {/* Diagonal rail stripes on left accent */}
        <path d="M40 118 L56 134 H72 L56 118 Z" fill="#1b2638" />
        <path d="M76 118 L92 134 H108 L92 118 Z" fill="#1b2638" />
        <path d="M112 118 L128 134 H144 L128 118 Z" fill="#1b2638" />
        {/* Stylized twin track chevrons on right */}
        <path
          d="M446 38 L478 72 L446 106"
          fill="none"
          stroke="#f25c3b"
          strokeWidth="9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M472 38 L504 72 L472 106"
          fill="none"
          stroke="#fbbf24"
          strokeWidth="9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Primary Russian display lettering */}
        <text
          x="40"
          y="64"
          fill="#f7f2e8"
          fontFamily="Unbounded, Manrope, sans-serif"
          fontWeight="800"
          fontSize="36"
          letterSpacing="1"
        >
          РЕЛЬСОВЫЙ
        </text>
        <text
          x="40"
          y="108"
          fill="#fbbf24"
          fontFamily="Unbounded, Manrope, sans-serif"
          fontWeight="900"
          fontSize="44"
          letterSpacing="2"
        >
          РЫВОК
        </text>
      </g>
    </svg>
  );
}

export function CoinIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#1b2638" />
      <circle cx="12" cy="12" r="8.5" fill="#fbbf24" />
      <circle cx="12" cy="12" r="6.2" fill="#f59e0b" />
      <path d="M12 7.2 L14.8 12 L12 16.8 L9.2 12 Z" fill="#fef3c7" />
    </svg>
  );
}

export function MagnetIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M6 5 v6 a6 6 0 0 0 12 0 V5 h-3.5 v6 a2.5 2.5 0 0 1 -5 0 V5 Z"
        fill="#e11d48"
        stroke="#1b2638"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect x="6" y="4" width="3.5" height="3.2" fill="#e2e8f0" stroke="#1b2638" strokeWidth="1" />
      <rect x="14.5" y="4" width="3.5" height="3.2" fill="#e2e8f0" stroke="#1b2638" strokeWidth="1" />
    </svg>
  );
}

export function SneakersIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M4 15 L8 8 L13 11 L20 13 L20 17 H4 Z"
        fill="#06b6d4"
        stroke="#1b2638"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect x="4" y="16" width="16" height="3" rx="1" fill="#fef3c7" stroke="#1b2638" strokeWidth="1.2" />
      <path d="M11 6 L16 4 L14 9 Z" fill="#f7f2e8" stroke="#1b2638" strokeWidth="1" />
    </svg>
  );
}

export function JetpackIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="6" y="4" width="5" height="12" rx="2.5" fill="#cbd5e1" stroke="#1b2638" strokeWidth="1.5" />
      <rect x="13" y="4" width="5" height="12" rx="2.5" fill="#cbd5e1" stroke="#1b2638" strokeWidth="1.5" />
      <path d="M6.5 16 L8.5 21 L10.5 16 Z" fill="#fbbf24" />
      <path d="M13.5 16 L15.5 21 L17.5 16 Z" fill="#fbbf24" />
      <rect x="8" y="8" width="8" height="3" fill="#f97316" />
    </svg>
  );
}

export function MultiplierIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon
        points="12,2 21,12 12,22 3,12"
        fill="#f59e0b"
        stroke="#1b2638"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <text
        x="12"
        y="15.5"
        textAnchor="middle"
        fill="#1b2638"
        fontFamily="Unbounded, sans-serif"
        fontWeight="900"
        fontSize="8.5"
      >
        x2
      </text>
    </svg>
  );
}

export function HoverboardIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M3 14 Q12 6 21 10 Q12 18 3 14 Z"
        fill="#0ea5e9"
        stroke="#1b2638"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <line x1="7" y1="12.5" x2="17" y2="10.5" stroke="#fef3c7" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
