import { PageHeader } from '../components/ui'
import Syllabus from '../components/Syllabus'
import { useStudy } from '../hooks/useStudy'
import { EXAMS } from '../../shared/syllabus'

export default function LearnPage() {
  const s = useStudy()
  return (
    <>
      <PageHeader title="Syllabus" intro={`Everything in ${EXAMS[s.exam].full}. Open a unit for its key ideas, practice, tests and games.`} />
      <Syllabus exam={s.exam} onExam={s.setExam} subject={s.subject} onSubject={s.setSubject} learning={s.learning} />
    </>
  )
}
