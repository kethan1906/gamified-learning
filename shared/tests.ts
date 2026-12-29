/** Tests that a teacher can set, and the paper each one opens. */
import { EXAMS, SUBJECT_NAMES, unitById, type Exam, type SubjectId } from './syllabus'

export const MOCKS = { jee: { title: 'JEE Main full mock', exam: 'jee' }, neet: { title: 'NEET full mock', exam: 'neet' }, 'jee-short': { title: 'JEE short mock', exam: 'jee' }, 'neet-short': { title: 'NEET short mock', exam: 'neet' } } as const
export type MockId = keyof typeof MOCKS
export type TestRequest = { kind: 'unit'; unit: string } | { kind: 'subject'; subject: SubjectId; exam: Exam } | { kind: 'mock'; pattern: MockId }
export interface TestInfo { /** The title of the paper, which is how a finished one is found again. */ title: string; name: string; request: TestRequest }

/** `laws`, `subject:jee:physics` or `mock:neet-short`. */
export const testOf = (target: string): TestInfo | null => {
  const [kind, a, b] = target.split(':'), unit = unitById.get(target)
  if (unit) return { title: `Test: ${unit.name}`, name: `Chapter test: ${unit.name}`, request: { kind: 'unit', unit: unit.id } }
  if (kind === 'mock' && Object.hasOwn(MOCKS, a ?? '') && b === undefined) return { title: MOCKS[a as MockId].title, name: MOCKS[a as MockId].title, request: { kind: 'mock', pattern: a as MockId } }
  if (kind === 'subject' && Object.hasOwn(EXAMS, a ?? '') && EXAMS[a as Exam].subjects.includes(b as SubjectId)) return { title: `Subject test: ${SUBJECT_NAMES[b as SubjectId]}`, name: `${EXAMS[a as Exam].name} subject test: ${SUBJECT_NAMES[b as SubjectId]}`, request: { kind: 'subject', subject: b as SubjectId, exam: a as Exam } }
  return null
}
