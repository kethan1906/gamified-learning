import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { PageHeader, Panel, QueryState } from '../components/ui'
import SubjectDiagram from '../components/ui/SubjectDiagram'
import { api } from '../lib/api'

export default function ChapterPage() {
  const { id = '' } = useParams(), chapter = useQuery({ queryKey: ['chapter', id], queryFn: () => api.chapter(id) })
  return (
    <QueryState query={chapter} page="This chapter did not open">
      {(c) => (
        <>
          <PageHeader title={c.title} crumbs={[['Subjects', '/learn'], [`${c.subjectName} quizzes`, `/subjects/${c.subjectId}`]]} intro={c.bestScore === null ? 'Read the notes, then test yourself.' : `Your best score is ${c.bestScore} of ${c.questions}.`}><Link to={`/quiz/${c.id}`} className="btn btn-primary">Take the quiz</Link></PageHeader>
          <div className="grid items-start gap-6 lg:grid-cols-[7fr_5fr]">
            <Panel title="Key ideas"><ol className="ideas">{c.notes.map((n) => <li key={n}>{n}</li>)}</ol></Panel>
            <div className="grid gap-6"><Panel title="Worth remembering"><ul className="grid gap-2">{c.formulas.map((f) => <li key={f} className="formula">{f}</li>)}</ul></Panel><Panel title={`Picture it: ${c.subjectName}`}><SubjectDiagram subjectId={c.subjectId} /></Panel></div>
          </div>
        </>
      )}
    </QueryState>
  )
}
