import type { ReactNode } from 'react'
import { AppRoot } from '@/components/AppRoot'
import { getNotifications } from '@/services/dashboard/api'

export default async function AppLayout({ children }: { children: ReactNode }) {
  return <AppRoot notifications={await getNotifications()}>{children}</AppRoot>
}
