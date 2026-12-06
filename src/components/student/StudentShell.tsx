'use client'
import Link from 'next/link'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { AlertCircle, Check, CornerDownLeft, Menu, Moon, PanelLeftClose, PanelLeftOpen, Search, Sun, Users } from 'lucide-react'
import { AppProvider, useApp, useCountdown } from '@/lib/store'
import { STUDENT_NAV, isStudentActive } from '@/lib/student-nav'
import type { StudentWorkspace } from '@/services/students/types'
import { LogoMark, Wordmark } from '../Shell'
import { Avatar, IconButton, Kbd, LiveDot, Tip, cn } from '../ui'
import { StudentProvider, useStudent } from './StudentProvider'

function Sidebar() {
  const { path, collapsed, setCollapsed, mobileNav, setMobileNav } = useApp()
  const { me, live, rk } = useStudent()
  const col = collapsed && !mobileNav
  return (
    <>
      {mobileNav && <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setMobileNav(false)} />}
      <aside aria-label="Sidebar" className={cn('fixed inset-y-0 left-0 z-50 flex shrink-0 flex-col border-r border-line bg-bg transition-[width,transform] duration-200 ease-out lg:static', col ? 'w-[60px]' : 'w-[240px]', mobileNav ? 'translate-x-0' : '-translate-x-full lg:translate-x-0')}>
        <div className={cn('flex h-[52px] items-center', col ? 'justify-center' : 'justify-between px-4')}>
          <Link href="/student" className="flex items-center gap-2.5" aria-label="LabCode student home"><LogoMark />{!col && <Wordmark />}</Link>
          {!col && <Tip text="Collapse  [" side="right"><button aria-label="Collapse sidebar" onClick={() => setCollapsed(true)} className="hidden rounded-md p-1.5 text-faint hover:bg-hover hover:text-ink lg:block"><PanelLeftClose size={15} /></button></Tip>}
        </div>
        <div className={cn('px-3 pb-2', col && 'px-2')}>
          {col ? <Tip text="Expand  [" side="right"><button aria-label="Expand sidebar" onClick={() => setCollapsed(false)} className="mx-auto flex size-9 items-center justify-center rounded-lg text-muted hover:bg-hover hover:text-ink"><PanelLeftOpen size={16} /></button></Tip> : (
            <div className="flex items-center gap-2.5 rounded-lg border border-line bg-surface px-2 py-1.5">
              <Avatar name={me.name} color="#4f46e5" size={28} />
              <span className="min-w-0 flex-1"><span className="block truncate text-[12.5px] font-medium leading-tight">{me.name}</span><span className="block truncate text-[11px] leading-tight text-muted">{me.branch} · {me.semester.replace('Semester ', 'Sem ')} · {me.group}</span></span>
              {rk && <span className="num rounded-md bg-brandsoft px-1.5 py-[1px] font-mono text-[10.5px] font-semibold text-brandink" title={`Class rank ${rk.rank} of ${rk.of}`}>#{rk.rank}</span>}
            </div>)}
        </div>
        <nav className={cn('flex-1 space-y-5 overflow-y-auto pt-2', col ? 'px-2' : 'px-3')} aria-label="Primary">
          {STUDENT_NAV.map((g) => (
            <div key={g.sec}>
              {!col && <div className="eyebrow mb-1.5 px-2">{g.sec}</div>}{col && <div className="mx-2 mb-2 border-t border-line" />}
              <ul className="space-y-px">{g.items.map((it) => {
                const active = isStudentActive(path, it.to)
                const link = (
                  <Link href={it.to} aria-current={active ? 'page' : undefined} aria-label={col ? it.l : undefined} className={cn('group relative flex h-8 items-center gap-2.5 rounded-lg px-2 text-[13px] font-medium transition-colors', col && 'justify-center', active ? 'bg-hover text-ink' : 'text-muted hover:bg-hover hover:text-ink')}>
                    <it.i size={16} strokeWidth={1.85} className={cn('shrink-0 transition-colors', active ? ('ai' in it && it.ai ? 'text-ai' : 'text-brandink') : 'text-faint group-hover:text-ink2')} />
                    {!col && <span className="flex-1 truncate">{it.l}</span>}
                    {'live' in it && it.live && live && (col ? <span className="live-dot absolute right-1.5 top-1.5 size-1.5 rounded-full bg-ok" /> : <span className="flex items-center gap-1.5 font-mono text-[10px] text-ok"><LiveDot />Live</span>)}
                  </Link>)
                return <li key={it.to}>{col ? <Tip text={it.l} side="right">{link}</Tip> : link}</li>
              })}</ul>
            </div>))}
        </nav>
        <div className={cn('border-t border-line p-2', col && 'flex justify-center')}>
          <Link href="/" className={cn('flex items-center gap-2.5 rounded-lg p-2 text-[12.5px] text-muted transition-colors hover:bg-hover hover:text-ink', col && 'size-9 justify-center p-0')} aria-label="Switch to teacher workspace"><Users size={15} className="shrink-0 text-faint" />{!col && 'Teacher workspace'}</Link>
        </div>
      </aside>
    </>
  )
}

function Crumbs() {
  const { path } = useApp()
  const parts = path.split('/').filter(Boolean)
  const cur = STUDENT_NAV.flatMap((g) => g.items).find((i) => i.to !== '/student' && isStudentActive(path, i.to))
  const label = cur?.l ?? 'Overview', sub = parts[2]
  return (
    <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-[13px] md:flex">
      <span className="text-muted">Student</span><span className="text-line2">/</span><span className={sub ? 'text-muted' : 'font-medium text-ink'}>{label}</span>
      {sub && <><span className="text-line2">/</span><span className="font-mono text-[12px] font-medium text-ink">{sub}</span></>}
    </nav>
  )
}
function LivePill() {
  const { live } = useStudent()
  const c = useCountdown(live?.s.telemetry?.remainingSec ?? 0)
  if (!live) return null
  return (
    <Link href={`/student/sessions/${live.s.id}`} className="hidden h-8 items-center gap-2 rounded-lg border border-line bg-surface px-2.5 text-[12px] transition-colors hover:bg-hover xl:flex" aria-label="Your live lab session">
      <LiveDot /><span className="font-medium">{live.s.title.split(' · ')[0]} live</span><span className="num font-mono text-muted">{c.h}:{c.m}:{c.sec}</span>
    </Link>
  )
}
function Palette() {
  const { palette, setPalette, nav, toggleDark, dark } = useApp()
  const [q, setQ] = useState(''), [i, setI] = useState(0)
  useEffect(() => { if (palette) { setQ(''); setI(0) } }, [palette])
  const items = useMemo(() => [
    ...STUDENT_NAV.flatMap((g) => g.items).map((x) => ({ g: 'Go to', l: x.l, run: () => nav(x.to), ic: <x.i size={15} /> })),
    { g: 'Preferences', l: dark ? 'Switch to light mode' : 'Switch to dark mode', run: toggleDark, ic: dark ? <Sun size={15} /> : <Moon size={15} /> },
    { g: 'Workspace', l: 'Teacher workspace', run: () => nav('/'), ic: <Users size={15} /> },
  ].filter((x) => x.l.toLowerCase().includes(q.toLowerCase())), [q, dark, nav, toggleDark])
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

function Frame({ children }: { children: ReactNode }) {
  const { dark, toggleDark, setPalette, setMobileNav, toasts, nav } = useApp()
  return (
    <div className="flex h-full">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-brand focus:px-3 focus:py-2 focus:text-white">Skip to content</a>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="z-20 flex h-[52px] shrink-0 items-center gap-2 border-b border-line bg-bg px-4 sm:px-6">
          <IconButton label="Open menu" className="lg:hidden" onClick={() => setMobileNav(true)}><Menu size={17} /></IconButton>
          <Crumbs /><div className="flex-1" /><LivePill />
          <button onClick={() => setPalette(true)} className="hidden h-8 w-[240px] items-center gap-2 rounded-lg border border-line bg-surface px-2.5 text-[13px] text-faint transition-colors hover:border-line2 hover:bg-hover sm:flex" aria-label="Search (Ctrl K)"><Search size={14} />Search<span className="ml-auto flex gap-0.5"><Kbd>⌘</Kbd><Kbd>K</Kbd></span></button>
          <IconButton label="Search" className="sm:hidden" onClick={() => setPalette(true)}><Search size={16} /></IconButton>
          <IconButton label={dark ? 'Switch to light mode' : 'Switch to dark mode'} onClick={toggleDark}>{dark ? <Sun size={16} /> : <Moon size={16} />}</IconButton>
        </header>
        <main id="main" tabIndex={-1} className="flex-1 overflow-y-auto focus:outline-none">{children}</main>
      </div>
      <Palette />
      <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex flex-col gap-2" aria-live="polite">{toasts.map((t) => <div key={t.id} role={t.kind === 'error' ? 'alert' : 'status'} className="pop pointer-events-auto flex items-center gap-2.5 rounded-xl border border-line bg-surface py-2.5 pl-3.5 pr-2.5 text-[13px] font-medium" style={{ boxShadow: 'var(--pop-shadow)' }}>{t.kind === 'error' ? <AlertCircle size={15} className="text-err" /> : <Check size={15} className="text-ok" />}<span>{t.msg}</span>{t.action && <button onClick={() => (t.action!.to ? nav(t.action!.to) : t.action!.run?.())} className="ml-1 rounded-md px-2 py-1 text-[12px] font-semibold text-brandink hover:bg-brandsoft">{t.action.label}</button>}</div>)}</div>
    </div>
  )
}
export function StudentRoot({ ctx, children }: { ctx: StudentWorkspace; children: ReactNode }) {
  return <AppProvider><StudentProvider ctx={ctx}><Frame>{children}</Frame></StudentProvider></AppProvider>
}
