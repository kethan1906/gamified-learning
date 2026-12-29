import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { EXAMS, type Exam, type SubjectId } from '../../shared/syllabus'
import { api } from '../lib/api'
import { useSession } from './useMe'

/** The exam and subject being looked at. The exam of a signed-in student is saved with the account. */
export const useStudy = () => {
  const session = useSession(), client = useQueryClient(), user = session.data?.user
  const [guestExam, setGuestExam] = useState<Exam>('jee'), [wanted, setSubject] = useState<SubjectId>(() => (new URLSearchParams(location.search).get('subject') as SubjectId | null) ?? 'physics')
  const exam = user?.exam ?? guestExam, subject = EXAMS[exam].subjects.includes(wanted) ? wanted : EXAMS[exam].subjects[0]
  const learning = useQuery({ queryKey: ['learning'], queryFn: api.learning, enabled: Boolean(user) })
  const setExam = (next: Exam) => {
    if (!user) return setGuestExam(next)
    client.setQueryData(['me'], { ...session.data!, user: { ...user, exam: next } })
    void api.updateMe({ exam: next }).then(() => client.invalidateQueries({ queryKey: ['dashboard'] }))
  }
  return { user, exam, setExam, subject, setSubject, learning: learning.data }
}
