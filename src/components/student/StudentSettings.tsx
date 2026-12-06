'use client'
import { useTransition } from 'react'
import { Bell, Eye, Palette as PaletteIcon, UserRound, Users } from 'lucide-react'
import { setViewAs } from '@/services/students/actions'
import { useApp } from '@/lib/store'
import { Field, Select, Toggle } from '../forms'
import { useStored } from '../monitor-bits'
import { Panel } from '../charts'
import { Avatar, Badge, Page, Segmented } from '../ui'
import { useStudent } from './StudentProvider'

type Prefs = { remind: boolean; feedback: boolean; weekly: boolean; lead: string; name: 'full' | 'initials' }
const DEFAULTS: Prefs = { remind: true, feedback: true, weekly: false, lead: '1 hour', name: 'full' }
const LEADS = ['15 minutes', '1 hour', '1 day'] as const

const Row = ({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) => <div className="flex items-center justify-between gap-6 py-3"><div className="min-w-0"><div className="text-[13.5px] font-medium">{title}</div>{hint && <div className="mt-0.5 text-[12px] text-muted">{hint}</div>}</div><div className="shrink-0">{children}</div></div>

export function StudentSettings() {
  const { me, ctx, rk } = useStudent()
  const { dark, toggleDark, toast, refresh } = useApp()
  const [prefs, setPrefs] = useStored<Prefs>('lc-stu-prefs:' + me.rollNo, DEFAULTS)
  const [pending, start] = useTransition()
  const set = <K extends keyof Prefs>(k: K, v: Prefs[K]) => { setPrefs((p) => ({ ...DEFAULTS, ...p, [k]: v })); toast('Preference saved') }
  const p = { ...DEFAULTS, ...prefs }
  const options = ctx.data.students.slice().sort((a, b) => a.rollNo.localeCompare(b.rollNo)).map((s) => ({ roll: s.rollNo, label: `${s.name} · ${s.rollNo} · ${s.branch} ${s.semester.replace('Semester ', 'Sem ')} ${s.group}` }))
  const cur = options.find((o) => o.roll === me.rollNo)?.label ?? ''
  const switchTo = (label: string) => { const o = options.find((x) => x.label === label); if (!o || o.roll === me.rollNo) return; start(async () => { const r = await setViewAs(o.roll); if (r.ok) { toast(`Now viewing as ${label.split(' · ')[0]}`); refresh() } else toast(r.message ?? 'Could not switch student', { kind: 'error' }) }) }
  return (
    <Page className="max-w-[760px] space-y-6">
      <header><div className="eyebrow">My workspace</div><h1 className="mt-2 text-[24px] font-semibold leading-tight tracking-[-0.025em]">Settings</h1><p className="mt-1.5 text-[13.5px] text-muted">Your profile, reminders and how you appear to classmates.</p></header>

      <Panel title="Profile" right={<UserRound size={15} className="text-faint" />}>
        <div className="flex items-center gap-4"><Avatar name={me.name} size={52} color="#4f46e5" /><div className="min-w-0"><div className="text-[16px] font-semibold tracking-[-0.01em]">{me.name}</div><div className="mt-1 flex flex-wrap items-center gap-2 text-[12.5px] text-muted"><span className="font-mono">{me.rollNo}</span><Badge>{me.branch}</Badge><Badge>{me.semester}</Badge><Badge mono>{me.group}</Badge><span>{me.academicYear}</span></div></div></div>
        <dl className="mt-4 grid gap-3 border-t border-line pt-4 text-[13px] sm:grid-cols-3"><div><dt className="text-[12px] text-muted">Email</dt><dd className="mt-0.5 truncate">{me.rollNo.toLowerCase()}@nova.edu</dd></div><div><dt className="text-[12px] text-muted">Class rank</dt><dd className="num mt-0.5">{rk ? `#${rk.rank} of ${rk.of}` : 'Not ranked yet'}</dd></div><div><dt className="text-[12px] text-muted">Institution</dt><dd className="mt-0.5">Nova Institute of Technology</dd></div></dl>
        <p className="mt-3 text-[12px] text-faint">Profile details are managed by your institution.</p>
      </Panel>

      <Panel title="Reminders" right={<Bell size={15} className="text-faint" />}>
        <div className="divide-y divide-line">
          <Row title="Remind me before a lab" hint="A notification before each scheduled session."><Toggle on={p.remind} onChange={(v) => set('remind', v)} label="Lab reminders" /></Row>
          {p.remind && <Row title="How early"><div className="w-36"><Select value={p.lead} onChange={(v) => set('lead', v)} options={LEADS} /></div></Row>}
          <Row title="Teacher feedback" hint="When feedback is added to a completed lab."><Toggle on={p.feedback} onChange={(v) => set('feedback', v)} label="Feedback notifications" /></Row>
          <Row title="Weekly progress summary" hint="A short recap of solved problems and streaks."><Toggle on={p.weekly} onChange={(v) => set('weekly', v)} label="Weekly summary" /></Row>
        </div>
        <p className="mt-3 text-[12px] text-faint">Reminder preferences are saved on this device for the prototype.</p>
      </Panel>

      <Panel title="Privacy and leaderboards" right={<Eye size={15} className="text-faint" />}>
        <Row title="How my name appears on leaderboards" hint="Applies to your own row when a leaderboard is visible to you."><Segmented label="Name display" value={p.name} onChange={(v) => set('name', v)} options={[{ value: 'full', label: 'Full name' }, { value: 'initials', label: 'Initials' }]} /></Row>
        <ul className="mt-3 space-y-1.5 border-t border-line pt-3 text-[12.5px] leading-relaxed text-muted"><li>Your teacher decides which rankings are shown. Hidden rankings stay private to everyone.</li><li>Your AI assistance history is visible only to you and your teachers. It never appears on a leaderboard.</li></ul>
      </Panel>

      <Panel title="Appearance" right={<PaletteIcon size={15} className="text-faint" />}>
        <Row title="Theme" hint="Matches the rest of LabCode."><Segmented label="Theme" value={dark ? 'dark' : 'light'} onChange={(v) => { if ((v === 'dark') !== dark) toggleDark() }} options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} /></Row>
      </Panel>

      <Panel title="Prototype controls" sub="Because this prototype has no sign-in, choose which student you’re viewing as" right={<Users size={15} className="text-faint" />}>
        <Field label="View as" htmlFor="view-as" hint="Try a Java or DBMS student to see the upcoming-lab countdown instead of the live session.">
          <Select id="view-as" value={cur} onChange={switchTo} options={options.map((o) => o.label)} />
        </Field>
        {pending && <p className="mt-2 text-[12px] text-muted" role="status">Switching student…</p>}
      </Panel>
    </Page>
  )
}
