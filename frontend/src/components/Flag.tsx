import type { Language } from '../types'

export function Flag({ language, size = 40 }: { language: Language; size?: number }) {
  return (
    <svg className="flag" width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      {language === 'ES' && (
        <>
          <path fill="#c8102e" d="M0 0h40v40H0z" />
          <path fill="#ffc72c" d="M0 11h40v18H0z" />
        </>
      )}
      {language === 'FR' && (
        <>
          <path fill="#fff" d="M0 0h40v40H0z" />
          <path fill="#1f3f95" d="M0 0h13.300v40H0z" />
          <path fill="#e1343f" d="M26.700 0H40v40H26.700z" />
        </>
      )}
      {language === 'EN' && (
        <>
          <path fill="#1b2f6e" d="M0 0h40v40H0z" />
          <path stroke="#fff" strokeWidth="8" d="m0 0 40 40M40 0 0 40" />
          <path stroke="#cf1f35" strokeWidth="3" d="m0 0 40 40M40 0 0 40" />
          <path stroke="#fff" strokeWidth="13" d="M20 0v40M0 20h40" />
          <path stroke="#cf1f35" strokeWidth="7" d="M20 0v40M0 20h40" />
        </>
      )}
    </svg>
  )
}
