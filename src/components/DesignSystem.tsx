'use client'
import { useState } from 'react'
import { Plus, Radio } from 'lucide-react'
import { Avatar, Badge, Button, Card, Delta, Dropdown, IconButton, Kbd, LiveDot, Page, ProgressBar, Segmented, SectionHead, Sparkline, Skeleton, type Tone } from '@/components/ui'

const SW = [
  ['Surfaces', [['bg', 'Page'], ['surface', 'Card'], ['sunken', 'Inset'], ['hover', 'Hover']]],
  ['Borders & text', [['line', 'Border'], ['line-2', 'Strong border'], ['faint', 'Faint'], ['muted', 'Muted'], ['ink-2', 'Body'], ['ink', 'Heading']]],
  ['Brand · Indigo', [['brand', 'Brand'], ['brand-ink', 'Brand text'], ['brand-soft', 'Soft']]],
  ['AI · Violet (AI only)', [['ai', 'AI'], ['ai-soft', 'AI soft']]],
  ['Semantic', [['ok', 'Success'], ['warn', 'Warning'], ['err', 'Error'], ['c-teal', 'Chart · teal']]],
] as const
const TYPE = [['Page title', 'text-[24px] font-semibold tracking-[-0.025em]', '24 / 600 · -2.5%'], ['Hero metric', 'num text-[34px] font-semibold tracking-[-0.03em]', '34 / 600 · tabular'], ['Section title', 'text-[15px] font-semibold tracking-[-0.01em]', '15 / 600'], ['Body', 'text-[13px]', '13 / 400'], ['Secondary', 'text-[12px] text-muted', '12 / 400 · muted'], ['Eyebrow · mono', 'eyebrow', 'JetBrains Mono 10.5 · caps']]

export function DesignSystem() {
  const [seg, setSeg] = useState('a'); const [dd, setDd] = useState('G1')
  return (
    <Page className="space-y-8">
      <header><div className="eyebrow">LabCode · v0.1</div><h1 className="mt-2 text-[24px] font-semibold tracking-[-0.025em]">Design system</h1><p className="mt-1.5 max-w-xl text-[13.5px] text-muted">Tokens and components shared by the teacher and student workspaces. Switch the theme from the top bar to preview both modes.</p></header>
      <Card><SectionHead eyebrow="Tokens" title="Color" />
        <div className="space-y-5">{SW.map(([g, items]) => <div key={g}><div className="mb-2 text-[12px] font-medium text-muted">{g}</div><div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">{items.map(([v, n]) => <div key={v}><div className="h-12 rounded-lg border border-line" style={{ background: `var(--${v})` }} /><div className="mt-1.5 text-[12px] font-medium">{n}</div><div className="font-mono text-[10.5px] text-faint">--{v}</div></div>)}</div></div>)}</div></Card>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card><SectionHead eyebrow="Tokens" title="Typography" /><p className="mb-4 text-[12px] text-muted">Geist for interface · JetBrains Mono for IDs, timers and code · tabular numerals for all figures.</p>
          <dl className="divide-y divide-line">{TYPE.map(([n, c, s]) => <div key={n} className="flex items-baseline justify-between gap-4 py-3"><dt className={c}>{n === 'Hero metric' ? '67.5%' : n === 'Eyebrow · mono' ? 'LS-241 · started 10:00' : n}</dt><dd className="shrink-0 font-mono text-[10.5px] text-faint">{s}</dd></div>)}</dl></Card>
        <Card><SectionHead eyebrow="Tokens" title="Shape & elevation" />
          <div className="grid grid-cols-3 gap-4 text-[12px] text-muted">{[['8px', 'Controls', 8], ['12px', 'Cards', 12], ['16px', 'Dialogs', 16]].map(([a, b, r]) => <div key={a as string}><div className="h-16 border border-line2 bg-sunken" style={{ borderRadius: r as number }} /><div className="mt-1.5 font-medium text-ink">{b}</div><div className="font-mono text-[10.5px]">{a}</div></div>)}</div>
          <p className="mt-5 text-[12.5px] leading-relaxed text-muted">Borders do the separating. Cards carry a 1px hairline and a barely-there shadow; only popovers and dialogs get real elevation. Spacing follows an 8px rhythm (4px for tight clusters).</p></Card>
      </div>
      <Card><SectionHead eyebrow="Components" title="Actions & controls" />
        <div className="flex flex-wrap items-center gap-3"><Button v="primary" icon={<Plus size={14} />}>Primary</Button><Button>Outline</Button><Button v="ghost">Ghost</Button><Button v="primary" disabled>Disabled</Button><Button size="sm">Small</Button><IconButton label="Live"><Radio size={16} /></IconButton><Kbd>⌘</Kbd><Kbd>K</Kbd>
          <Dropdown label="Group" value={dd} onChange={setDd} options={[{ value: 'G1' }, { value: 'G2' }]} width={140} />
          <Segmented label="Demo" value={seg} onChange={setSeg} options={[{ value: 'a', label: 'Score' }, { value: 'b', label: 'Accuracy' }]} /></div></Card>
      <Card><SectionHead eyebrow="Components" title="Status, data & feedback" />
        <div className="grid gap-6 md:grid-cols-3">
          <div className="space-y-3"><div className="text-[12px] font-medium text-muted">Badges</div><div className="flex flex-wrap gap-1.5">{(['neutral', 'brand', 'ok', 'warn', 'err', 'ai'] as Tone[]).map((t) => <Badge key={t} tone={t}>{t === 'ai' ? 'AI assisted' : t}</Badge>)}<Badge mono>LC-106</Badge></div><div className="flex items-center gap-3"><span className="inline-flex items-center gap-1.5 text-[12px]"><LiveDot />Live</span><Delta v={3} suffix=" pts" /><Delta v={-2.7} invert /><Delta v={-4} /></div></div>
          <div className="space-y-3"><div className="text-[12px] font-medium text-muted">Progress & sparkline</div><ProgressBar value={72} tone="ok" /><ProgressBar value={46} tone="warn" /><ProgressBar value={28} tone="ai" /><Sparkline data={[4, 6, 5, 8, 9, 12]} height={36} /></div>
          <div className="space-y-3"><div className="text-[12px] font-medium text-muted">Avatars & loading</div><div className="flex -space-x-1.5">{['Diya Sharma', 'Rohan Iyer', 'Meera Nair', 'Kabir Singh'].map((n, i) => <span key={n} className="rounded-full ring-2 ring-surface"><Avatar name={n} size={28} color={['#4f46e5', '#0e8f9c', '#d97706', '#8239d9'][i]} /></span>)}</div><Skeleton className="h-3 w-3/4" /><Skeleton className="h-3 w-1/2" /></div>
        </div></Card>
    </Page>
  )
}
