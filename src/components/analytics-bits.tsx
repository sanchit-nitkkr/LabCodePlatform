'use client'
import { useMemo } from 'react'
import { buildDataset, type Dataset } from '@/lib/analytics'
import type { AnalyticsData } from '@/services/students/types'
import { Dropdown } from './ui'

export const useDataset = (d: AnalyticsData): Dataset => useMemo(() => buildDataset(d.students, d.labs, d.records), [d.students, d.labs, d.records])

export const opts = (all: string, vals: string[]) => [{ value: 'All', label: all }, ...vals.map((v) => ({ value: v, label: v }))]
export const uniq = (v: string[]) => [...new Set(v)].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
export function Filter({ label, value, options, onChange, width = 180 }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void; width?: number }) {
  return <Dropdown label={label} value={value} options={options} onChange={onChange} width={width} />
}

const esc = (v: unknown) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
/** Client-side CSV download. A leading BOM keeps Excel from mangling non-ASCII names. */
export function downloadCsv(name: string, header: string[], rows: (string | number | null)[][]) {
  const text = '\ufeff' + [header, ...rows].map((r) => r.map(esc).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export const fmtDate = (d: string, o: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) => new Date(d + 'T00:00:00').toLocaleDateString('en-US', o)
export const pct = (n: number) => `${Math.round(n)}%`
export const num1 = (n: number) => (Math.round(n * 10) / 10).toString()
