'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { MoreHorizontal } from 'lucide-react'
import { cn } from './ui'

export type MenuItem = { k: string; l: string; icon: ReactNode; danger?: boolean; disabled?: boolean; hint?: string; divider?: boolean }
/** Row action menu rendered in a portal so scrolling tables never clip it. Keyboard accessible. */
export function ActionMenu({ label, items, onSelect }: { label: string; items: MenuItem[]; onSelect: (k: string) => void }) {
  const [pos, setPos] = useState<{ x: number; y: number; up: boolean } | null>(null)
  const btn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!pos) return
    const close = () => setPos(null)
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { close(); btn.current?.focus() } }
    addEventListener('resize', close); addEventListener('keydown', key); document.getElementById('main')?.addEventListener('scroll', close)
    return () => { removeEventListener('resize', close); removeEventListener('keydown', key); document.getElementById('main')?.removeEventListener('scroll', close) }
  }, [pos])
  return (
    <>
      <button ref={btn} aria-label={label} aria-haspopup="menu" aria-expanded={!!pos} onClick={(e) => { e.stopPropagation(); const r = btn.current!.getBoundingClientRect(); setPos(pos ? null : { x: r.right, y: r.bottom, up: r.bottom + items.length * 34 + 24 > innerHeight }) }} className={cn('rounded-md p-1.5 text-muted transition-colors hover:bg-hover hover:text-ink', pos && 'bg-hover text-ink')}><MoreHorizontal size={16} /></button>
      {pos && createPortal(<>
        <div className="fixed inset-0 z-[60]" onClick={() => setPos(null)} />
        <div role="menu" className="pop fixed z-[61] w-[212px] rounded-xl border border-line bg-surface p-1" style={{ left: Math.max(8, pos.x - 212), top: pos.up ? undefined : pos.y + 4, bottom: pos.up ? innerHeight - pos.y + 36 : undefined, boxShadow: 'var(--pop-shadow)' }}
          onKeyDown={(e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const it = [...e.currentTarget.querySelectorAll<HTMLElement>('[role=menuitem]:not([aria-disabled=true])')]; const i = it.indexOf(document.activeElement as HTMLElement); it[(i + (e.key === 'ArrowDown' ? 1 : -1) + it.length) % it.length]?.focus() } }}
          ref={(el) => el?.querySelector<HTMLElement>('[role=menuitem]:not([aria-disabled=true])')?.focus()}>
          {items.map((it) => (
            <div key={it.k}>{it.divider && <div className="my-1 border-t border-line" />}
              <button role="menuitem" aria-disabled={it.disabled} title={it.disabled ? it.hint : undefined} onClick={(e) => { e.stopPropagation(); if (it.disabled) return; setPos(null); onSelect(it.k) }}
                className={cn('flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[13px] focus:outline-none', it.disabled ? 'cursor-not-allowed text-faint' : cn('hover:bg-hover focus:bg-hover', it.danger ? 'text-err' : 'text-ink2'))}>
                <span className={it.danger && !it.disabled ? '' : 'text-faint'}>{it.icon}</span><span className="flex-1">{it.l}</span>
              </button></div>))}
        </div></>, document.body)}
    </>
  )
}
