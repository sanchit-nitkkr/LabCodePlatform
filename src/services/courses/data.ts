import type { CourseCatalog } from './types'

/** Static reference data. Replace with the response of GET /courses/catalog when the backend exists. */
export const COURSE_CATALOG: CourseCatalog = {
  branches: ['MCA', 'B.Tech CSE'],
  semesters: ['Semester 1', 'Semester 2', 'Semester 3', 'Semester 4'],
  groups: ['G1', 'G2'],
  academicYears: ['2024–25', '2023–24'],
  teachers: ['Prof. Priya Rao', 'Dr. Anil Kumar', 'Ms. Farah Khan (Lab Assistant)'],
  subjects: ['Data Structures Lab', 'Java Programming Lab', 'DBMS Lab'],
  topics: ['Arrays & Searching', 'Strings', 'Stacks & Queues', 'Linked Lists', 'Hashing', 'Graphs', 'Trees', 'Heaps', 'Sorting', 'Recursion', 'OOP', 'SQL & Joins'],
  languages: ['Java', 'Python', 'C++', 'C', 'JavaScript'],
  timeComplexities: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'O(n²)', 'O(V + E)', 'O((V + E) log V)'],
  spaceComplexities: ['O(1)', 'O(log n)', 'O(n)', 'O(V + E)', 'O(n²)'],
  problemQualityCriteria: ['Readability', 'Naming conventions', 'Code duplication', 'Cyclomatic complexity', 'Estimated vs expected complexity'],
  problemAiModes: [
    { v: 'disabled', t: 'Disabled', d: 'No AI assistance on this problem.' },
    { v: 'concept', t: 'Conceptual hints only', d: 'Guidance on approach and ideas. Never code.' },
    { v: 'debug', t: 'Debugging assistance', d: 'Hints plus help locating the cause of a failing case.' },
    { v: 'limited', t: 'Limited requests', d: 'Hints and debugging, capped per student.' },
  ],
  sessionAiModes: [{ v: 'problem', t: 'Use each problem’s policy' }, { v: 'disabled', t: 'Disabled for this session' }, { v: 'concept', t: 'Conceptual hints only' }, { v: 'debug', t: 'Debugging assistance' }, { v: 'limited', t: 'Limited requests' }],
  lateRules: [{ v: 'none', t: 'Not allowed' }, { v: 'grace10', t: '10 minute grace, 10% penalty' }, { v: 'grace30', t: '30 minute grace, 25% penalty' }],
  resultVisibility: [{ v: 'immediate', t: 'Show results immediately' }, { v: 'after', t: 'After the session ends' }, { v: 'manual', t: 'Hold until I release them' }],
}
