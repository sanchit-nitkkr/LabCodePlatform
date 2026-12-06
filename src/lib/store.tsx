'use client'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { usePathname, useRouter } from 'next/navigation'

export type ToastOpts = { kind?: 'ok' | 'error'; action?: { label: string; to?: string; run?: () => void } }
type Toast = { id: number; msg: string } & ToastOpts
type Ctx = {
  path: string; nav: (p: string) => void; replace: (p: string) => void; refresh: () => void; dark: boolean; toggleDark: () => void
  collapsed: boolean; setCollapsed: (b: boolean | ((v: boolean) => boolean)) => void
  mobileNav: boolean; setMobileNav: (b: boolean) => void
  palette: boolean; setPalette: (b: boolean) => void
  toast: (m: string, o?: ToastOpts) => void; toasts: Toast[]
}
const C = createContext<Ctx>(null as never)
export const useApp = () => useContext(C)

export function AppProvider({ children }: { children: ReactNode }) {
  const path = usePathname() || '/'
  const router = useRouter()
  const [dark, setDark] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const [palette, setPalette] = useState(false)
  const [toasts, setToasts] = useState<Toast[]>([])
  // Persisted preferences are read after mount so server and client markup match.
  useEffect(() => { setDark(document.documentElement.classList.contains('dark')); setCollapsed(localStorage.getItem('lc-collapsed') === '1') }, [])
  useEffect(() => { setMobileNav(false); document.getElementById('main')?.scrollTo(0, 0) }, [path])
  const toggleDark = useCallback(() => setDark((d) => { const n = !d; document.documentElement.classList.toggle('dark', n); localStorage.setItem('lc-dark', n ? '1' : '0'); return n }), [])
  const setCollapsedP = useCallback((v: boolean | ((x: boolean) => boolean)) => setCollapsed((c) => { const n = typeof v === 'function' ? v(c) : v; localStorage.setItem('lc-collapsed', n ? '1' : '0'); return n }), [])
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p) }
      const t = e.target as HTMLElement
      if (e.key === '[' && !/input|textarea|select/i.test(t.tagName)) setCollapsedP((v) => !v)
    }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [setCollapsedP])
  const nav = useCallback((p: string) => router.push(p), [router])
  const replace = useCallback((p: string) => router.replace(p), [router])
  const refresh = useCallback(() => router.refresh(), [router])
  const toast = useCallback((msg: string, o?: ToastOpts) => { const id = Date.now() + Math.random(); setToasts((t) => [...t, { id, msg, ...o }]); setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), o?.action ? 5200 : 3200) }, [])
  const value = useMemo(() => ({ path, nav, replace, refresh, dark, toggleDark, collapsed, setCollapsed: setCollapsedP, mobileNav, setMobileNav, palette, setPalette, toast, toasts }), [path, nav, replace, refresh, dark, toggleDark, collapsed, setCollapsedP, mobileNav, palette, toast, toasts])
  return <C.Provider value={value}>{children}</C.Provider>
}

export function useCountdown(seconds: number) {
  const [s, setS] = useState(seconds)
  useEffect(() => { setS(seconds) }, [seconds])
  useEffect(() => { const t = setInterval(() => setS((v) => Math.max(0, v - 1)), 1000); return () => clearInterval(t) }, [])
  const p = (n: number) => String(n).padStart(2, '0')
  return { s, h: p(Math.floor(s / 3600)), m: p(Math.floor((s % 3600) / 60)), sec: p(s % 60) }
}
export const fmtIn = (sec: number) => { if (sec <= 0) return 'now'; const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60); return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : h ? `${h}h ${m}m` : `${Math.max(1, m)}m` }
