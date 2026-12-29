import { EXAMS } from '../../shared/syllabus'
import Syllabus from '../components/Syllabus'
import { ExamSwitch, PageHeader } from '../components/ui'
import { useStudy } from '../hooks/useStudy'
import { useGames } from '../hooks/useGames'

export default function LearnPage() {
  const s = useStudy(), games = useGames(s.learning)
  return (
    <>
      <PageHeader title="Subjects" intro={`Everything in ${EXAMS[s.exam].full}, chapter by chapter.`}><ExamSwitch exam={s.exam} onChange={s.setExam} /></PageHeader>
      <Syllabus exam={s.exam} subject={s.subject} onSubject={s.setSubject} learning={s.learning} games={games} />
    </>
  )
}
