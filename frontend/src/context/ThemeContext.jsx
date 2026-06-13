import { createContext, useContext, useState } from 'react'

const ThemeContext = createContext()

export function ThemeProvider({ children }) {
  const [dark, setDark] = useState(() => {
    const isDark = localStorage.getItem('theme') === 'dark'
    // Apply class immediately on load so there's no flash
    if (isDark) document.documentElement.classList.add('dark')
    return isDark
  })

  const toggle = () => {
    const next = !dark
    // Apply CSS class synchronously — before React re-renders — so the
    // Tailwind dark: styles and the chart color props change at the same time.
    document.documentElement.classList.toggle('dark', next)
    localStorage.setItem('theme', next ? 'dark' : 'light')
    setDark(next)
  }

  return (
    <ThemeContext.Provider value={{ dark, toggle }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  return useContext(ThemeContext)
}
