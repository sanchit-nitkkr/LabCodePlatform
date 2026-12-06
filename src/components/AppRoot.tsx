'use client'
import { useEffect, useState, type ReactNode } from 'react'
import { AppProvider, useApp } from '@/lib/store'
import type { LiveBannerResponse } from '@/services/sessions/types'
import type { Notification } from '@/services/dashboard/types'
import { Shell } from './Shell'
import { getLiveBanner } from '@/services/sessions/actions'

function Inner({ children, notifications }: { children: ReactNode; notifications: Notification[] }) {
  const { path } = useApp()
  const [state, setState] = useState<LiveBannerResponse>({ live: null, count: 0 })
  // Refetch whenever the route changes so status changes (start/end) are reflected in the shell.
  useEffect(() => { let on = true; getLiveBanner().then((r) => on && setState(r)).catch(() => {}); return () => { on = false } }, [path])
  return <Shell live={state.live} liveCount={state.count} notifications={notifications}>{children}</Shell>
}
export function AppRoot({ children, notifications }: { children: ReactNode; notifications: Notification[] }) { return <AppProvider><Inner notifications={notifications}>{children}</Inner></AppProvider> }
