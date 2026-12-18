import { m } from '../paraglide/messages.js'

/** Ștampila violet: singurul element decorativ al site-ului. Decorativă, deci ascunsă cititoarelor de ecran. */
export function Stamp({ className = '' }: { className?: string }) {
  const text = m.stamp_text()
  return (
    <svg
      viewBox="0 0 200 200"
      aria-hidden="true"
      className={`stamp-in text-ink ${className}`}
      style={{ transform: 'rotate(-9deg)' }}
    >
      <defs>
        <path id="stamp-ring" d="M100,100 m-72,0 a72,72 0 1,1 144,0 a72,72 0 1,1 -144,0" />
        <filter id="stamp-ink">
          <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="1" seed="7" />
          <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -0.9 1.55" />
          <feComposite in="SourceGraphic" operator="in" />
        </filter>
      </defs>
      <g filter="url(#stamp-ink)" fill="none" stroke="currentColor">
        {/* Inelul exterior în tricolor: albastru, galben, roșu, în sensul acelor de ceas. */}
        <path
          d="M 108.2 6.4 A 94 94 0 0 1 185.2 139.7"
          stroke="var(--color-ro-blue)"
          strokeWidth="7"
        />
        <path
          d="M 177 153.9 A 94 94 0 0 1 23 153.9"
          stroke="var(--color-ro-yellow)"
          strokeWidth="7"
        />
        <path
          d="M 14.8 139.7 A 94 94 0 0 1 91.8 6.4"
          stroke="var(--color-ro-red)"
          strokeWidth="7"
        />
        <circle cx="100" cy="100" r="85" strokeWidth="2" />
        <circle cx="100" cy="100" r="50" strokeWidth="2.5" />
        <text
          fill="currentColor"
          stroke="none"
          fontFamily="var(--font-display)"
          fontSize="18"
          fontWeight="800"
          letterSpacing="2"
        >
          <textPath href="#stamp-ring" startOffset="0" textLength="440">
            {text} ✦ {text} ✦
          </textPath>
        </text>
        <text
          x="100"
          y="114"
          textAnchor="middle"
          fill="currentColor"
          stroke="none"
          fontFamily="var(--font-display)"
          fontSize="46"
          fontWeight="800"
          style={{ fontStretch: '75%' }}
        >
          lei
        </text>
      </g>
    </svg>
  )
}
