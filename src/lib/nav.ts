import { BarChart3, BookOpen, FlaskConical, HelpCircle, LayoutGrid, Radio, Settings, Users } from 'lucide-react'

export const isActive = (path: string, to: string) => (to === '/' ? path === '/' : path === to || path.startsWith(to + '/'))
export const NAV = [
  { sec: 'Workspace', items: [
    { l: 'Overview', to: '/', i: LayoutGrid }, { l: 'Lab Sessions', to: '/sessions', i: FlaskConical }, { l: 'Problem Library', to: '/problems', i: BookOpen },
    { l: 'Live Monitoring', to: '/monitoring', i: Radio, live: true }, { l: 'Students', to: '/students', i: Users }, { l: 'Reports & Analytics', to: '/reports', i: BarChart3 } ] },
  { sec: 'Preferences', items: [{ l: 'Settings', to: '/settings', i: Settings }, { l: 'Help & Support', to: '/help', i: HelpCircle }] },
]
