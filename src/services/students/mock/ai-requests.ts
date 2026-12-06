import { short } from '@/lib/analytics'
import { h01 } from '../../shared/hash'
import { AI_PROMPTS } from '../../sessions/mock/live-content'
import type { AiRequest, LabRecord } from '../types'

/* MOCK DATA SOURCE. Assistant requests are generated from each problem's recorded request count. A backend replaces
   this with the stored assistant log. */
export function aiRequestsOf(sid: string, recs: LabRecord[]): AiRequest[] {
  const out: AiRequest[] = []
  for (const r of recs) if (r.attended) for (const [pi, p] of r.problems.entries()) for (let k = 0; k < p.ai; k++) {
    const dbg = h01(sid, p.pid, r.lab, 'aity', k) < 0.45
    const pool = dbg ? AI_PROMPTS.debug : AI_PROMPTS.hint
    const [h, m] = (r.startTime || '10:00').split(':').map(Number)
    const t = h * 60 + m + 10 + pi * 25 + k * 7
    out.push({ id: `${r.lab}-${p.pid}-${k}`, at: `${r.date} ${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`, lab: short(r.title), labId: r.lab, problem: p.title, diff: p.diff, type: dbg ? 'Debugging help' : 'Conceptual hint', prompt: pool[Math.floor(h01(sid, p.pid, r.lab, 'aip2', k) * pool.length)] })
  }
  return out.sort((a, b) => b.at.localeCompare(a.at))
}
