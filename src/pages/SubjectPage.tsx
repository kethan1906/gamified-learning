import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { Element, PageHeader, QueryState, SubjectBanner } from '../components/ui'
import { api } from '../lib/api'

export default function SubjectPage() {
  const { id } = useParams()
  const subjects = useQuery({ queryKey: ['subjects'], queryFn: api.subjects })
  return (
    <QueryState query={subjects}>
      {(list) => {
        const subject = list.find((s) => s.id === id)
        if (!subject) return <PageHeader title="Subject not found"><Link to="/home" className="btn">All subjects</Link></PageHeader>
        const papers = subject.kind === 'paper'
        return (
          <>
            <Link to="/home" className="link justify-self-start">All subjects</Link>
            <section className="panel overflow-hidden !p-0">
              <h1><SubjectBanner id={subject.id} name={subject.name} count={subject.chapters.length} /></h1>
              <p className="px-5 pt-2">{subject.blurb} {papers ? 'Each paper has 12 questions: four from each subject.' : 'Each chapter has notes and six questions, from easy to hard.'}</p>
              <ol className="p-5">
                {subject.chapters.map((c, i) => (
                  <li key={c.id} className="rule flex flex-wrap items-center gap-x-4 gap-y-3 py-4 first:border-0">
                    <Element symbol={String(i + 1)} className={`mini ${c.bestScore === null ? 'plain' : subject.id}`} />
                    <div className="min-w-[180px] flex-1"><h2 className="text-lg font-bold">{c.title}</h2><p className="hint">{c.bestScore === null ? 'Not tried yet' : `Best score ${c.bestScore} of ${c.questions}`}</p></div>
                    {!papers && <Link to={`/chapters/${c.id}`} className="btn btn-small">Read notes</Link>}
                    <Link to={`/quiz/${c.id}`} className="btn btn-small btn-primary">{papers ? 'Start paper' : 'Take quiz'}</Link>
                  </li>
                ))}
              </ol>
            </section>
          </>
        )
      }}
    </QueryState>
  )
}
