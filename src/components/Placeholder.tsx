import Link from 'next/link'
import { ArrowLeft, Construction } from 'lucide-react'
import { NAV } from '@/lib/nav'
import { Badge, Card, Page } from '@/components/ui'

const PLANNED: Record<string, string[]> = {
  settings: ['Profile and notification preferences', 'Peer visibility controls', 'Institution and group management'],
  help: ['Guides and keyboard shortcuts', 'Definitions for every metric', 'Contact support'],
}
export function Placeholder({ section }: { section: string }) {
  const item = NAV.flatMap((g) => g.items).find((i) => i.to === '/' + section)
  return (
    <Page className="max-w-[760px] pt-16">
      <Card className="text-center" pad="p-10">
        <div className="mx-auto mb-4 flex size-11 items-center justify-center rounded-xl border border-line bg-sunken text-muted">{item ? <item.i size={20} strokeWidth={1.75} /> : <Construction size={20} />}</div>
        <Badge tone="brand" mono>Coming later</Badge>
        <h1 className="mt-3 text-[22px] font-semibold tracking-[-0.02em]">{item?.l ?? 'Page'}</h1>
        <p className="mx-auto mt-1.5 max-w-md text-[13.5px] text-muted">This workspace is planned for a later phase. The shell, navigation and design system are ready for it.</p>
        {PLANNED[section] && <ul className="mx-auto mt-6 max-w-sm space-y-2 text-left text-[13px] text-ink2">{PLANNED[section].map((t) => <li key={t} className="flex gap-2.5"><span className="mt-[7px] size-1 shrink-0 rounded-full bg-faint" />{t}</li>)}</ul>}
        <div className="mt-7 flex justify-center gap-2">
          <Link href="/" className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[13px] font-medium transition-colors hover:bg-hover"><ArrowLeft size={14} />Back to overview</Link>
          {section === 'help' && <Link href="/design-system" className="inline-flex h-8 items-center rounded-lg bg-brand px-3 text-[13px] font-medium text-white hover:brightness-110">View design system</Link>}
        </div>
      </Card>
    </Page>
  )
}
