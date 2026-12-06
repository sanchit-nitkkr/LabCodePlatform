import type { DashboardFilters, DashboardTrends, GroupId, TrendMetric } from '@/services/dashboard/types'

export type Metric = Extract<TrendMetric, 'score' | 'accuracy' | 'completion'>
const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length

/** Filter-aware series. Non-default semester/subject apply a small deterministic offset (demo only). */
export function seriesFor(t: DashboardTrends, f: DashboardFilters, group: string, sem: string, subj: string) {
  const ids: GroupId[] = group === 'Group G1' ? ['G1'] : group === 'Group G2' ? ['G2'] : ['G1', 'G2']
  const off = (sem === f.semesters[0] ? 0 : 3) + (subj === f.subjects[0] ? 0 : subj === f.subjects[1] ? -2 : 2)
  const pick = (g: GroupId, k: TrendMetric) => t.series[g][k].map((v) => Math.max(5, Math.min(99, v + (k === 'ai' ? -off / 2 : off))))
  const mix = (k: TrendMetric) => t.labs.map((_, i) => Math.round(avg(ids.map((g) => pick(g, k)[i])) * 10) / 10)
  return {
    ids, enrolled: ids.reduce((a, g) => a + t.enrolled[g], 0),
    avg: { score: mix('score'), accuracy: mix('accuracy'), completion: mix('completion'), attendance: mix('attendance'), ai: mix('ai') },
    g1: pick('G1', 'score'), g2: pick('G2', 'score'),
    byGroup: (k: Metric) => ({ G1: pick('G1', k), G2: pick('G2', k) }),
  }
}
