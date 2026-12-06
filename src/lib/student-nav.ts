import { FileCode2, FlaskConical, Gauge, LayoutGrid, Settings, Sparkles, Trophy, TrendingUp } from 'lucide-react'

export const isStudentActive = (path: string, to: string) => (to === '/student' ? path === '/student' : path === to || path.startsWith(to + '/'))
export const STUDENT_NAV = [
  { sec: 'My workspace', items: [
    { l: 'Overview', to: '/student', i: LayoutGrid }, { l: 'My Lab Sessions', to: '/student/sessions', i: FlaskConical, live: true }, { l: 'My Performance', to: '/student/performance', i: TrendingUp },
    { l: 'Submissions', to: '/student/submissions', i: FileCode2 }, { l: 'Code Quality', to: '/student/quality', i: Gauge }, { l: 'AI Assistance', to: '/student/ai', i: Sparkles, ai: true }, { l: 'Leaderboard', to: '/student/leaderboard', i: Trophy } ] },
  { sec: 'Preferences', items: [{ l: 'Settings', to: '/student/settings', i: Settings }] },
]
