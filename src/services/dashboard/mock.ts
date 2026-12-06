import type { ActivityItem, DashboardFilters, DashboardTrends, HardProblem, Notification, SupportStudent } from './types'

/* MOCK DATA SOURCE. Static analytics for the teacher dashboard. Every figure on the dashboard is derived from the
   series below so cards, charts and lists stay internally consistent. A backend replaces this file. */
export const TRENDS: DashboardTrends = {
  labs: [
    { id: 1, short: 'L01', name: 'Arrays & Binary Search' }, { id: 2, short: 'L02', name: 'Linked Lists' }, { id: 3, short: 'L03', name: 'Stack Implementation' },
    { id: 4, short: 'L04', name: 'Queues & Deques' }, { id: 5, short: 'L05', name: 'Hashing Techniques' }, { id: 6, short: 'L06', name: 'Trees & BST' },
  ],
  series: {
    G1: { score: [54, 58, 61, 63, 66, 69], accuracy: [47, 50, 54, 57, 60, 63], completion: [62, 67, 70, 73, 76, 79], attendance: [88, 90, 89, 92, 93, 94], ai: [19, 17, 16, 14, 12, 10] },
    G2: { score: [51, 55, 60, 62, 63, 66], accuracy: [44, 48, 52, 55, 57, 60], completion: [58, 63, 68, 70, 72, 75], attendance: [85, 87, 88, 90, 91, 92], ai: [21, 19, 17, 15, 14, 12] },
  },
  enrolled: { G1: 31, G2: 31 },
}
export const FILTERS: DashboardFilters = {
  semesters: ['MCA · Semester 2', 'MCA · Semester 1'],
  subjects: ['Data Structures Lab', 'Java Programming Lab', 'DBMS Lab'],
  groups: ['All groups', 'Group G1', 'Group G2'],
}
export const SUPPORT: SupportStudent[] = [
  { id: 's03', name: 'Rohan Iyer', group: 'G1', roll: '24MCA203', reason: 'Score down 12 pts over two labs', metric: '41%', tone: 'err', trend: [58, 55, 52, 47, 44, 41], color: '#6366f1' },
  { id: 's04', name: 'Ananya Reddy', group: 'G1', roll: '24MCA204', reason: '6 failed attempts on Detect Cycle', metric: '5 labs', tone: 'warn', trend: [52, 50, 55, 49, 46, 48], color: '#0e8f9c' },
  { id: 's05', name: 'Aditi Sharma', group: 'G2', roll: '24MCA301', reason: 'Attendance 64%, missed Lab 06', metric: '64%', tone: 'err', trend: [78, 74, 70, 70, 66, 64], color: '#d97706' },
  { id: 's06', name: 'Meera Nair', group: 'G1', roll: '24MCA206', reason: 'Solving 2.4× slower than class', metric: '2.4×', tone: 'warn', trend: [34, 38, 41, 40, 45, 48], color: '#ec4899' },
  { id: 's07', name: 'Karan Malhotra', group: 'G2', roll: '24MCA302', reason: '9 hint requests in Lab 06', metric: '9 hints', tone: 'ai', trend: [3, 4, 4, 6, 7, 9], color: '#8239d9' },
]
export const HARD: HardProblem[] = [
  { id: 'LC-106', title: 'Graph Traversal (BFS/DFS)', diff: 'Hard', acc: 38, attempts: 4.6, fail: 'Queue not reset between components' },
  { id: 'LC-112', title: 'Detect Cycle in Directed Graph', diff: 'Hard', acc: 33, attempts: 4.9, fail: 'Missing recursion-stack tracking' },
  { id: 'LC-105', title: 'Hashing with Chaining', diff: 'Medium', acc: 47, attempts: 3.4, fail: 'Wrong load-factor rounding' },
  { id: 'LC-103', title: 'Min Stack', diff: 'Medium', acc: 52, attempts: 2.8, fail: 'Min not restored after pop' },
  { id: 'LC-107', title: 'Merge Sort Inversions', diff: 'Medium', acc: 58, attempts: 2.6, fail: 'Overflow with int counters' },
]
export const ACTIVITY: ActivityItem[] = [
  { k: 'accepted', who: 'Diya Sharma', what: 'solved', ref: 'BFS Traversal', t: '11:47' },
  { k: 'review', who: 'Vihaan Gupta', what: 'flagged for review on', ref: 'Detect Cycle', t: '11:44' },
  { k: 'ai', who: 'Rohan Iyer', what: 'asked for a conceptual hint on', ref: 'DFS Traversal', t: '11:41' },
  { k: 'error', who: 'Kabir Singh', what: 'hit a compile error on', ref: 'Connected Components', t: '11:38' },
  { k: 'done', who: 'Aarav Mehta', what: 'completed all 4 problems', t: '11:33' },
  { k: 'join', who: 'Isha Patel', what: 'joined the session', t: '11:29' },
]
export const NOTIFICATIONS: Notification[] = [
  { title: '4 submissions need review', detail: 'Lab 07 · G1, flagged by activity patterns', ago: '2m', tone: 'warn' },
  { title: 'Lab 07 · G2 starts at 14:00', detail: 'Room C-204, 31 students enrolled', ago: '14m', tone: 'brand' },
  { title: 'Aarav Mehta finished early', detail: 'All 4 problems accepted in 58 minutes', ago: '27m', tone: 'ok' },
  { title: 'Hint usage up in Lab 06', detail: '9 recorded hint requests from one student', ago: '1d', tone: 'ai' },
]
