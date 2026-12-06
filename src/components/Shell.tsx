'use client'
import Link from 'next/link'
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AlertCircle, GraduationCap, BarChart3, BookOpen, Bell, Check, ChevronsUpDown, CornerDownLeft, FlaskConical, HelpCircle, LayoutGrid, LifeBuoy, Menu, Moon, PanelLeftClose, PanelLeftOpen, Palette as PaletteIcon, Plus, Radio, Search, Settings, Sun, Users, LogOut, UserRound } from 'lucide-react'
import { useApp, useCountdown } from '@/lib/store'
import { NAV, isActive } from '@/lib/nav'
import type { LiveBanner } from '@/services/sessions/types'
import type { Notification } from '@/services/dashboard/types'
import { Avatar, Badge, IconButton, Kbd, LiveDot, Popover, Tip, cn } from './ui'

export function LogoMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden className="shrink-0">
      <rect width="28" height="28" rx="8" fill="var(--brand)" />
      <path d="M9.5 7v10.5a1.5 1.5 0 0 0 1.5 1.5h3" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
      <rect x="16" y="17.8" width="4.6" height="2.4" rx=".6" fill="#fff" className="caret" />
    </svg>
  )
}
export const Wordmark = () => <span className="text-[15px] font-semibold tracking-[-0.02em]">LabCode</span>

const INSTITUTIONS = [{ n: 'Nova Institute of Technology', d: 'MCA Department', c: '#111827' }, { n: 'Nova School of Computing', d: 'B.Tech CSE', c: '#4f46e5' }]

function Sidebar() {
  const { path, collapsed, setCollapsed, mobileNav, setMobileNav, nav } = useApp()
  const [inst, setInst] = useState(0)
  const { count } = useContext(LiveContext)
  const col = collapsed && !mobileNav
  const I = INSTITUTIONS[inst]
  return (
    <>
      {mobileNav && <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setMobileNav(false)} />}
      <aside aria-label="Sidebar" className={cn('fixed inset-y-0 left-0 z-50 flex shrink-0 flex-col border-r border-line bg-bg transition-[width,transform] duration-200 ease-out lg:static', col ? 'w-[60px]' : 'w-[240px]', mobileNav ? 'translate-x-0' : '-translate-x-full lg:translate-x-0')}>
        <div className={cn('flex h-[52px] items-center', col ? 'justify-center' : 'justify-between px-4')}>
          <Link href="/" className="flex items-center gap-2.5" aria-label="LabCode home"><LogoMark />{!col && <Wordmark />}</Link>
          {!col && <Tip text="Collapse  [" side="right"><button aria-label="Collapse sidebar" onClick={() => setCollapsed(true)} className="hidden rounded-md p-1.5 text-faint hover:bg-hover hover:text-ink lg:block"><PanelLeftClose size={15} /></button></Tip>}
        </div>

        <div className={cn('px-3 pb-2', col && 'px-2')}>
          {col ? (
            <Tip text="Expand  [" side="right"><button aria-label="Expand sidebar" onClick={() => setCollapsed(false)} className="mx-auto flex size-9 items-center justify-center rounded-lg text-muted hover:bg-hover hover:text-ink"><PanelLeftOpen size={16} /></button></Tip>
          ) : (
            <Popover className="w-[232px] p-1" trigger={({ open, toggle }) => (
              <button onClick={toggle} aria-haspopup="menu" aria-expanded={open} className="flex w-full items-center gap-2.5 rounded-lg border border-line bg-surface px-2 py-1.5 text-left transition-colors hover:bg-hover">
                <span className="flex size-7 items-center justify-center rounded-md font-mono text-[10px] font-semibold text-white" style={{ background: I.c }}>NI</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-[12.5px] font-medium leading-tight">{I.n}</span><span className="block text-[11px] leading-tight text-muted">{I.d}</span></span>
                <ChevronsUpDown size={13} className="text-faint" />
              </button>)}>
              {(close) => <div role="menu"><div className="eyebrow px-2.5 py-1.5">Institution</div>{INSTITUTIONS.map((x, k) => <button key={x.n} role="menuitem" onClick={() => { setInst(k); close() }} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-hover"><span className="flex size-7 items-center justify-center rounded-md font-mono text-[10px] font-semibold text-white" style={{ background: x.c }}>NI</span><span className="min-w-0 flex-1"><span className="block truncate text-[13px]">{x.n}</span><span className="block text-[11px] text-muted">{x.d}</span></span>{k === inst && <Check size={14} className="text-brandink" />}</button>)}</div>}
            </Popover>
          )}
        </div>

        <nav className={cn('flex-1 space-y-5 overflow-y-auto pt-2', col ? 'px-2' : 'px-3')} aria-label="Primary">
          {NAV.map((g) => (
            <div key={g.sec}>
              {!col && <div className="eyebrow mb-1.5 px-2">{g.sec}</div>}
              {col && <div className="mx-2 mb-2 border-t border-line" />}
              <ul className="space-y-px">
                {g.items.map((it) => {
                  const active = isActive(path, it.to)
                  const link = (
                    <Link href={it.to} aria-current={active ? 'page' : undefined} aria-label={col ? it.l : undefined} className={cn('group relative flex h-8 items-center gap-2.5 rounded-lg px-2 text-[13px] font-medium transition-colors', col && 'justify-center', active ? 'bg-hover text-ink' : 'text-muted hover:bg-hover hover:text-ink')}>
                      <it.i size={16} strokeWidth={1.85} className={cn('shrink-0 transition-colors', active ? 'text-brandink' : 'text-faint group-hover:text-ink2')} />
                      {!col && <span className="flex-1 truncate">{it.l}</span>}
                      {'live' in it && it.live && count > 0 && (col ? <span className="live-dot absolute right-1.5 top-1.5 size-1.5 rounded-full bg-ok" /> : <span className="flex items-center gap-1.5 font-mono text-[10px] text-ok"><LiveDot />{count}</span>)}
                    </Link>)
                  return <li key={it.to}>{col ? <Tip text={it.l} side="right">{link}</Tip> : link}</li>
                })}
              </ul>
            </div>))}
        </nav>

        <div className={cn('border-t border-line p-2', col && 'flex justify-center')}>
          <Popover className="bottom-full mb-1.5 w-[216px] p-1" trigger={({ open, toggle }) => (
            <button onClick={toggle} aria-haspopup="menu" aria-expanded={open} className={cn('flex items-center gap-2.5 rounded-lg p-1.5 text-left transition-colors hover:bg-hover', col ? 'size-9 justify-center' : 'w-[224px]')}>
              <Avatar name="Priya Rao" color="#0e8f9c" size={28} />
              {!col && <><span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium leading-tight">Prof. Priya Rao</span><span className="block truncate text-[11px] leading-tight text-muted">Lab Instructor · MCA</span></span><ChevronsUpDown size={13} className="text-faint" /></>}
            </button>)}>
            {(close) => <div role="menu">{[[UserRound, 'Profile'], [Settings, 'Settings'], [LifeBuoy, 'Help & support'], [GraduationCap, 'Student workspace']].map(([Ic, t]: any) => <button key={t} role="menuitem" onClick={() => { close(); nav(t === 'Settings' ? '/settings' : t === 'Profile' ? '/settings' : t === 'Student workspace' ? '/student' : '/help') }} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] hover:bg-hover"><Ic size={15} className="text-faint" />{t}</button>)}<div className="my-1 border-t border-line" /><button role="menuitem" className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] text-muted hover:bg-hover"><LogOut size={15} className="text-faint" />Sign out</button></div>}
          </Popover>
        </div>
      </aside>
    </>
  )
}

function Crumbs() {
  const { path } = useApp()
  const parts = path.split('/').filter(Boolean)
  const cur = NAV.flatMap((g) => g.items).find((i) => i.to !== '/' && isActive(path, i.to))
  const label = path === '/' ? 'Overview' : parts[0] === 'design-system' ? 'Design system' : cur?.l ?? 'Overview'
  const sub = parts[1] === 'new' ? 'New' : parts[1]
  const sub2 = parts[2]
  return (
    <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-[13px] md:flex">
      <span className="text-muted">Nova Institute</span><span className="text-line2">/</span>
      <span className={sub ? 'text-muted' : 'font-medium text-ink'}>{label}</span>
      {sub && <><span className="text-line2">/</span><span className={cn(sub2 ? 'text-muted' : 'font-medium text-ink', parts[1] !== 'new' && 'font-mono text-[12px]')}>{sub}</span></>}{sub2 && <><span className="text-line2">/</span><span className="font-medium capitalize text-ink">{sub2}</span></>}
    </nav>
  )
}
const LiveContext = createContext<{ live: LiveBanner; count: number }>({ live: null, count: 0 })
function LivePill() {
  const { live } = useContext(LiveContext)
  const c = useCountdown(live?.remainingSec ?? 0)
  if (!live) return null
  return (
    <Link href={`/sessions/${live.code}`} className="hidden h-8 items-center gap-2 rounded-lg border border-line bg-surface px-2.5 text-[12px] transition-colors hover:bg-hover xl:flex" aria-label="Live session in progress">
      <LiveDot /><span className="font-medium">{live.title.split(' · ')[0]} · {live.group}</span><span className="num font-mono text-muted">{c.h}:{c.m}:{c.sec}</span>
    </Link>
  )
}
function Notifications({ items }: { items: Notification[] }) {
  const [read, setRead] = useState(false)
  const col = { warn: 'bg-warnsoft text-warn', brand: 'bg-brandsoft text-brandink', ok: 'bg-oksoft text-ok', ai: 'bg-aisoft text-ai' } as Record<string, string>
  return (
    <Popover align="right" className="w-[348px] max-w-[92vw]" trigger={({ open, toggle }) => (
      <IconButton label="Notifications" onClick={toggle} aria-expanded={open} aria-haspopup="dialog"><Bell size={16} />{!read && <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-err ring-2 ring-bg" />}</IconButton>)}>
      {() => <div role="dialog" aria-label="Notifications">
        <div className="flex items-center justify-between border-b border-line px-4 py-2.5"><span className="text-[13px] font-semibold">Notifications</span><button onClick={() => setRead(true)} className="text-[12px] text-brandink hover:underline">Mark all read</button></div>
        <ul>{items.map((n, i) => <li key={i} className={cn('flex gap-3 border-b border-line px-4 py-3 last:border-0 hover:bg-hover', !read && i < 2 && 'bg-brandsoft/40')}><span className={cn('mt-0.5 size-1.5 shrink-0 rounded-full', !read && i < 2 ? 'bg-brand' : 'bg-transparent')} /><div className="min-w-0 flex-1"><div className="text-[13px] font-medium leading-snug">{n.title}</div><div className="mt-0.5 text-[12px] text-muted">{n.detail}</div></div><span className={cn('mt-0.5 h-fit rounded px-1 font-mono text-[10px]', col[n.tone])}>{n.ago}</span></li>)}</ul>
      </div>}
    </Popover>
  )
}

function CommandPalette() {
  const { palette, setPalette, nav, toggleDark, dark } = useApp()
  const [q, setQ] = useState(''); const [i, setI] = useState(0)
  useEffect(() => { if (palette) { setQ(''); setI(0) } }, [palette])
  const items = useMemo(() => {
    const all = [
      ...NAV.flatMap((g) => g.items).map((x) => ({ g: 'Go to', l: x.l, run: () => nav(x.to), ic: <x.i size={15} /> })),
      { g: 'Create', l: 'Create problem', run: () => nav('/problems/new'), ic: <Plus size={15} /> },
      { g: 'Create', l: 'Create lab session', run: () => nav('/sessions/new'), ic: <Plus size={15} /> },
      { g: 'Preferences', l: dark ? 'Switch to light mode' : 'Switch to dark mode', run: toggleDark, ic: dark ? <Sun size={15} /> : <Moon size={15} /> },
      { g: 'Preferences', l: 'Open design system', run: () => nav('/design-system'), ic: <PaletteIcon size={15} /> },
    ]
    return all.filter((x) => x.l.toLowerCase().includes(q.toLowerCase()))
  }, [q, dark])
  if (!palette) return null
  const go = (k: number) => { const x = items[k]; if (x) { setPalette(false); x.run() } }
  return (
    <div className="fixed inset-0 z-[90] flex items-start justify-center px-4 pt-[14vh]" role="dialog" aria-modal aria-label="Command palette">
      <div className="absolute inset-0 bg-black/40" onClick={() => setPalette(false)} />
      <div className="pop relative w-full max-w-[540px] overflow-hidden rounded-2xl border border-line bg-surface" style={{ boxShadow: 'var(--pop-shadow)' }}>
        <div className="flex items-center gap-3 border-b border-line px-4"><Search size={16} className="text-faint" />
          <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setI(0) }} aria-label="Search commands" placeholder="Search pages and actions…" className="h-12 flex-1 bg-transparent text-[14px] outline-none placeholder:text-faint"
            onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setI((v) => Math.min(items.length - 1, v + 1)) } else if (e.key === 'ArrowUp') { e.preventDefault(); setI((v) => Math.max(0, v - 1)) } else if (e.key === 'Enter') go(i); else if (e.key === 'Escape') setPalette(false) }} /><Kbd>esc</Kbd></div>
        <ul className="max-h-[320px] overflow-y-auto p-1.5" role="listbox">
          {!items.length && <li className="px-4 py-10 text-center text-[13px] text-muted">No results for “{q}”</li>}
          {items.map((x, k) => <li key={x.l}>{(k === 0 || items[k - 1].g !== x.g) && <div className="eyebrow px-2.5 pb-1 pt-2.5">{x.g}</div>}
            <button role="option" aria-selected={k === i} onMouseEnter={() => setI(k)} onClick={() => go(k)} className={cn('flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-[13px]', k === i ? 'bg-hover text-ink' : 'text-ink2')}><span className="text-faint">{x.ic}</span><span className="flex-1">{x.l}</span>{k === i && <CornerDownLeft size={13} className="text-faint" />}</button></li>)}
        </ul>
      </div>
    </div>
  )
}

export function Shell({ children, live = null, liveCount = 0, notifications }: { children: ReactNode; live?: LiveBanner; liveCount?: number; notifications: Notification[] }) {
  const { dark, toggleDark, setPalette, setMobileNav, toasts, nav } = useApp()
  return (
    <LiveContext.Provider value={{ live, count: liveCount }}>
    <div className="flex h-full">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-brand focus:px-3 focus:py-2 focus:text-white">Skip to content</a>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="z-20 flex h-[52px] shrink-0 items-center gap-2 border-b border-line bg-bg px-4 sm:px-6">
          <IconButton label="Open menu" className="lg:hidden" onClick={() => setMobileNav(true)}><Menu size={17} /></IconButton>
          <Crumbs /><div className="flex-1" />
          <LivePill />
          <button onClick={() => setPalette(true)} className="hidden h-8 w-[240px] items-center gap-2 rounded-lg border border-line bg-surface px-2.5 text-[13px] text-faint transition-colors hover:border-line2 hover:bg-hover sm:flex" aria-label="Search (Ctrl K)"><Search size={14} />Search<span className="ml-auto flex gap-0.5"><Kbd>⌘</Kbd><Kbd>K</Kbd></span></button>
          <IconButton label="Search" className="sm:hidden" onClick={() => setPalette(true)}><Search size={16} /></IconButton>
          <Notifications items={notifications} />
          <IconButton label={dark ? 'Switch to light mode' : 'Switch to dark mode'} onClick={toggleDark}>{dark ? <Sun size={16} /> : <Moon size={16} />}</IconButton>
        </header>
        <main id="main" tabIndex={-1} className="flex-1 overflow-y-auto focus:outline-none">{children}</main>
      </div>
      <CommandPalette />
      <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex flex-col gap-2" aria-live="polite">{toasts.map((t) => <div key={t.id} role={t.kind === 'error' ? 'alert' : 'status'} className="pop pointer-events-auto flex items-center gap-2.5 rounded-xl border border-line bg-surface py-2.5 pl-3.5 pr-2.5 text-[13px] font-medium" style={{ boxShadow: 'var(--pop-shadow)' }}>{t.kind === 'error' ? <AlertCircle size={15} className="text-err" /> : <Check size={15} className="text-ok" />}<span>{t.msg}</span>{t.action && <button onClick={() => (t.action!.to ? nav(t.action!.to) : t.action!.run?.())} className="ml-1 rounded-md px-2 py-1 text-[12px] font-semibold text-brandink hover:bg-brandsoft">{t.action.label}</button>}</div>)}</div>
    </div>
    </LiveContext.Provider>
  )
}
void Badge
