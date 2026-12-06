'use client'
import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { agg, buildDataset, series, type Agg, type Dataset, type RankInfo } from '@/lib/analytics'
import { type LabRecord } from '@/services/students/types'
import { classStats, stuStats, warmSim, type ClassStats, type Sim, type SimProblem, type Stu, type StuStats } from '@/services/sessions/mock/live-sim'
import type { StudentWorkspace, StudentSession } from '@/services/students/types'
import type { StudentSummary } from '@/services/students/types'

export type LiveBundle = { s: StudentSession; sim: Sim; problems: SimProblem[]; stu: Stu; stats: StuStats; cls: ClassStats; earned: number; total: number }
export type Done = { s: StudentSession; rec: LabRecord }
export type Bundle = {
  ctx: StudentWorkspace; ds: Dataset; me: StudentSummary; mine: LabRecord[]; att: LabRecord[]; rk: RankInfo | undefined; peers: LabRecord[]; a: Agg; c: Agg
  clsSeries: Map<string, Agg>; sessions: StudentSession[]; live: LiveBundle | null; upcoming: StudentSession[]; completed: Done[]; missed: Done[]; pendingProblems: number
  poolLabel: string; poolKeys: Set<string>; today: string
}
const C = createContext<Bundle>(null as never)
export const useStudent = () => useContext(C)

export function StudentProvider({ ctx, children }: { ctx: StudentWorkspace; children: ReactNode }) {
  const { data, roll, sessions } = ctx
  const value = useMemo<Bundle>(() => {
    const ds = buildDataset(data.students, data.labs, data.records)
    const me = data.students.find((s) => s.rollNo === roll)!
    const mine = (ds.bySid.get(me.id) ?? []).slice().sort((a, b) => a.date.localeCompare(b.date))
    const rk = ds.ranks.get(me.id), pool = ds.pools.find((p) => p.key === rk?.pool)
    const poolKeys = new Set(pool?.assessments.map((x) => x.key))
    const peers = ds.recs.filter((r) => poolKeys.has(r.key))
    const clsSeries = new Map(series(peers, ds.assess).map((x) => [x.a.key, x.g]))
    const live = (() => {
      const s = sessions.find((x) => x.status === 'Live'); if (!s) return null
      const byId = new Map(data.students.map((x) => [x.id, x]))
      const roster = s.participantIds.map((id) => byId.get(id)).filter((x): x is StudentSummary => !!x).map((x) => ({ id: x.id, name: x.name, roll: x.rollNo, group: x.group, session: s.id }))
      const problems: SimProblem[] = s.problems.map((p) => ({ code: p.id, title: p.title, difficulty: p.difficulty, topic: p.topic, tests: p.tests, marks: p.marks }))
      const sim = warmSim(roster, problems), stu = sim.students.find((x) => x.id === me.id)
      if (!stu) return null
      return { s, sim, problems, stu, stats: stuStats(stu, problems, sim.t), cls: classStats(sim, sim.students, problems), earned: stu.cells.reduce((t, c, i) => t + (c.st === 'A' ? problems[i].marks : 0), 0), total: problems.reduce((t, p) => t + p.marks, 0) } satisfies LiveBundle
    })()
    const upcoming = sessions.filter((s) => s.status === 'Upcoming').sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime))
    const done = sessions.filter((s) => s.status === 'Completed').sort((a, b) => (b.date + b.startTime).localeCompare(a.date + a.startTime)).map((s) => ({ s, rec: mine.find((r) => r.lab === s.id) })).filter((x): x is Done => !!x.rec)
    const pendingProblems = (live ? live.problems.length - live.stats.solved : 0) + upcoming.reduce((t, s) => t + s.problems.length, 0)
    return { ctx, ds, me, mine, att: mine.filter((r) => r.attended), rk, peers, a: agg(mine), c: agg(peers), clsSeries, sessions, live, upcoming, completed: done.filter((x) => x.rec.attended), missed: done.filter((x) => !x.rec.attended), pendingProblems, poolLabel: rk?.pool ?? '', poolKeys, today: data.today }
  }, [ctx, data, roll, sessions])
  return <C.Provider value={value}>{children}</C.Provider>
}
