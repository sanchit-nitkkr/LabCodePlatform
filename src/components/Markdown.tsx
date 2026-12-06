import { Fragment, type ReactNode } from 'react'
import { cn } from './ui'

const SYM: [RegExp, string][] = [[/\\le\b/g, '≤'], [/\\ge\b/g, '≥'], [/\\ne\b/g, '≠'], [/\\times/g, '×'], [/\\cdot/g, '·'], [/\\infty/g, '∞'], [/\\sum/g, 'Σ'], [/\\log/g, 'log'], [/\\lfloor/g, '⌊'], [/\\rfloor/g, '⌋']]
export function Math_({ src }: { src: string }) {
  let s = src; SYM.forEach(([r, v]) => (s = s.replace(r, v)))
  const parts = s.split(/(\^\{[^}]*\}|\^\w|_\{[^}]*\}|_\w)/g)
  return <span className="whitespace-nowrap font-serif text-[1.06em] italic text-ink">{parts.map((p, i) => p.startsWith('^') ? <sup key={i} className="text-[.72em] not-italic">{p.replace(/[\^{}]/g, '')}</sup> : p.startsWith('_') ? <sub key={i} className="text-[.72em] not-italic">{p.replace(/[_{}]/g, '')}</sub> : <Fragment key={i}>{p}</Fragment>)}</span>
}
export function Inline({ text }: { text: string }): ReactNode {
  return <>{text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\$[^$]+\$)/g).map((t, i) =>
    t.startsWith('`') && t.length > 2 ? <code key={i} className="rounded bg-sunken px-1 py-px font-mono text-[0.88em] text-brandink">{t.slice(1, -1)}</code>
      : t.startsWith('**') && t.length > 4 ? <strong key={i} className="font-semibold text-ink">{t.slice(2, -2)}</strong>
      : t.startsWith('*') && t.length > 2 ? <em key={i}>{t.slice(1, -1)}</em>
      : t.startsWith('$') && t.length > 2 ? <Math_ key={i} src={t.slice(1, -1)} />
      : <Fragment key={i}>{t}</Fragment>)}</>
}
/** Minimal Markdown: paragraphs, #/##/### headings, - lists, ``` fences, `code`, **bold**, *italic*, $math$. */
export function Markdown({ text, className }: { text: string; className?: string }) {
  const lines = text.replace(/\r/g, '').split('\n'); const out: ReactNode[] = []; let i = 0; let k = 0
  while (i < lines.length) {
    const l = lines[i]
    if (l.startsWith('```')) { const buf: string[] = []; i++; while (i < lines.length && !lines[i].startsWith('```')) buf.push(lines[i++]); i++; out.push(<pre key={k++} className="overflow-x-auto rounded-lg border border-line bg-sunken p-3 font-mono text-[12px] leading-relaxed text-ink2">{buf.join('\n')}</pre>); continue }
    const h = /^(#{1,3})\s+(.*)/.exec(l); if (h) { out.push(<h4 key={k++} className="pt-1 text-[13.5px] font-semibold text-ink"><Inline text={h[2]} /></h4>); i++; continue }
    if (/^\s*([-*]|\d+\.)\s+/.test(l)) { const items: string[] = []; const ord = /^\s*\d+\./.test(l); while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*([-*]|\d+\.)\s+/, '')); const L = ord ? 'ol' : 'ul'; out.push(<L key={k++} className={cn('space-y-1 pl-5', ord ? 'list-decimal' : 'list-disc')}>{items.map((x, j) => <li key={j} className="marker:text-faint"><Inline text={x} /></li>)}</L>); continue }
    if (!l.trim()) { i++; continue }
    const buf: string[] = []; while (i < lines.length && lines[i].trim() && !lines[i].startsWith('```') && !/^(#{1,3}\s|\s*([-*]|\d+\.)\s)/.test(lines[i])) buf.push(lines[i++])
    out.push(<p key={k++}><Inline text={buf.join(' ')} /></p>)
  }
  return <div className={cn('space-y-2.5 text-[13.5px] leading-[1.65] text-ink2', className)}>{out}</div>
}
