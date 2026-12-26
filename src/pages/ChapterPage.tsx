import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { PageHeader, Panel, QueryState } from '../components/ui'
import SubjectDiagram from '../components/ui/SubjectDiagram'
import { api } from '../lib/api'

export default function ChapterPage() {
  const { id = '' } = useParams()
  const chapter = useQuery({ queryKey: ['chapter', id], queryFn: () => api.chapter(id) })
  return (
    <QueryState query={chapter}>
      {(c) => (
        <>
          <Link to={`/subjects/${c.subjectId}`} className="link justify-self-start">All {c.subjectName} chapters</Link>
          <PageHeader title={c.title} intro={c.bestScore === null ? 'Read the notes, then test yourself.' : `Your best score is ${c.bestScore} of ${c.questions}.`}>
            <Link to={`/quiz/${c.id}`} className="btn btn-primary">Take the quiz</Link>
          </PageHeader>
          <div className="grid items-start gap-6 lg:grid-cols-[7fr_5fr]">
            <Panel title="Key ideas"><ul className="grid list-disc gap-3 pl-5 text-lg">{c.notes.map((n) => <li key={n}>{n}</li>)}</ul></Panel>
            <div className="grid gap-6">
              <Panel title="Worth remembering"><ul className="grid gap-2">{c.formulas.map((f) => <li key={f} className="caption text-lg font-medium">{f}</li>)}</ul></Panel>
              <Panel title={`Picture it: ${c.subjectName}`}><SubjectDiagram subjectId={c.subjectId} /></Panel>
            </div>
          </div>
        </>
      )}
    </QueryState>
  )
}
