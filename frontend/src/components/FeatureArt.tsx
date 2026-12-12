import type { Feature } from '../features'

export function FeatureArt({ feature }: { feature: Feature['id'] }) {
  return (
    <svg className="feature-art" viewBox="0 0 200 130" aria-hidden="true">
      {feature === 'flashcards' && (
        <>
          <rect x="62" y="18" width="92" height="84" rx="14" fill="#1d4a42" transform="rotate(11 108 60)" />
          <rect x="52" y="20" width="92" height="84" rx="14" fill="#ee6c52" transform="rotate(2 98 62)" />
          <rect x="42" y="24" width="92" height="84" rx="14" fill="#fff" transform="rotate(-7 88 66)" />
          <g transform="rotate(-7 88 66)">
            <text x="88" y="66" textAnchor="middle" fontSize="23" fontWeight="700" fill="#14231f">hola</text>
            <path d="M66 82h44" stroke="#abe9b4" strokeWidth="7" strokeLinecap="round" />
          </g>
        </>
      )}
      {feature === 'reader' && (
        <>
          <path d="M100 32c-18-13-43-14-64-8v80c21-6 46-5 64 8z" fill="#fff" />
          <path d="M100 32c18-13 43-14 64-8v80c-21-6-46-5-64 8z" fill="#fdf3e3" />
          <path d="M50 46c12-2 24-1 35 4M50 62c12-2 24-1 35 4M50 78c12-2 24-1 35 4M150 46c-12-2-24-1-35 4M150 78c-12-2-24-1-35 4" stroke="#c9b79b" strokeWidth="5" strokeLinecap="round" fill="none" />
          <rect x="112" y="55" width="62" height="25" rx="9" fill="#1d4a42" />
          <path d="m128 78 5 11 8-11z" fill="#1d4a42" />
          <text x="143" y="72.500" textAnchor="middle" fontSize="14" fontWeight="700" fill="#fff">livre</text>
        </>
      )}
      {feature === 'sentences' && (
        <>
          <path d="M30 34a16 16 0 0 1 16-16h86a16 16 0 0 1 16 16v30a16 16 0 0 1-16 16H70L50 98V80h-4a16 16 0 0 1-16-16z" fill="#fff" />
          <path d="M50 44v10M62 36v26M74 42v14M86 32v34M98 40v18M110 36v26M122 44v10" stroke="#5546c7" strokeWidth="6" strokeLinecap="round" />
          <circle cx="150" cy="86" r="26" fill="#1d4a42" />
          <path d="M143 74v24l19-12z" fill="#fff" />
        </>
      )}
    </svg>
  )
}
