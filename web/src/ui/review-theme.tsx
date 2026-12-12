import { createContext, useContext, useLayoutEffect, useState } from 'react'
import type { ReactNode } from 'react'
import darkMark from '../assets/scena-lockup-dark.svg?raw'
import lightMark from '../assets/scena-lockup-light.svg?raw'
import darkSymbol from '../assets/scena-symbol-dark.svg?no-inline'
import lightSymbol from '../assets/scena-symbol-light.svg?no-inline'
import { IconButton } from './review-controls'

type Theme = 'light' | 'dark'
const themeKey = 'scena/review-theme'
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)')
const ThemeContext = createContext({ theme: 'light' as Theme, automatic: false, choose: (_next: Theme) => {} })

function storedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(themeKey)
    if (value === 'light' || value === 'dark') return value
  } catch {}
  return null
}

export function ReviewTheme({ children, automatic = false }: { children: ReactNode, automatic?: boolean }) {
  const [preference, setPreference] = useState(storedTheme)
  const [systemDark, setSystemDark] = useState(() => systemTheme.matches)
  const theme = (!automatic && preference) || (systemDark ? 'dark' : 'light')

  useLayoutEffect(() => {
    const update = () => setSystemDark(systemTheme.matches)
    systemTheme.addEventListener('change', update)
    return () => systemTheme.removeEventListener('change', update)
  }, [])

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  function choose(next: Theme) {
    if (automatic) return
    setPreference(next)
    try { localStorage.setItem(themeKey, next) } catch {}
  }
  return <ThemeContext.Provider value={{ theme, automatic, choose }}>{children}</ThemeContext.Provider>
}

export function useReviewTheme() {
  return useContext(ThemeContext)
}

export function BrandBar({ compact = false, children }: { compact?: boolean, children?: ReactNode }) {
  const { theme, automatic, choose } = useReviewTheme()
  return <header className={'brand-bar flex shrink-0 items-center justify-between gap-3 ' +
    (compact ? 'brand-bar-compact' : 'border-0 border-b border-solid border-border bg-panel')}>
    {compact ? <img className="block shrink-0" src={theme === 'dark' ? darkSymbol : lightSymbol}
      width={25} height={25} alt="Scena" /> : <span role="img" aria-label="Scena" className="brand-lockup block shrink-0">
      <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: theme === 'dark' ? darkMark : lightMark }} />
    </span>}
    {children}
    {!automatic && <div role="group" aria-label="Review theme" className="theme-picker flex shrink-0 gap-0.5 rounded-control border border-solid border-border p-0.5">
      <IconButton icon="sun" label="Light" aria-pressed={theme === 'light'} onClick={() => choose('light')}>
        <span className="max-[375px]:sr-only">Light</span>
      </IconButton>
      <IconButton icon="moon" label="Dark" aria-pressed={theme === 'dark'} onClick={() => choose('dark')}>
        <span className="max-[375px]:sr-only">Dark</span>
      </IconButton>
    </div>}
  </header>
}
