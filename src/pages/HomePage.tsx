import { useQuery } from '@tanstack/react-query'
import { Check, Flame } from 'lucide-react'
import { Link } from 'react-router-dom'
import { DAILY_BONUS } from '../../shared/progression'
import { Element, Meter, PageHeader, Panel, QueryState, SubjectBanner } from '../components/ui'
import LevelMeter from '../components/ui/LevelMeter'
import { useMe } from '../hooks/useMe'
import { api } from '../lib/api'

export default function HomePage() {
  const { user, stats } = useMe()
  const subjects = useQuery({ queryKey: ['subjects'], queryFn: api.subjects })
  return (
    <>
      <PageHeader title={`Hello, ${user.name}`} intro="Quizzes, notes and exam papers. The games are one tap away."><Link to="/" className="btn btn-primary">Play the games</Link></PageHeader>
      <div className="grid gap-6 md:grid-cols-2">
        <Panel title="Your quiz level">
          <LevelMeter xp={stats.xp} />
          <p className="mt-3 flex items-center gap-2"><Flame size={18} aria-hidden /><span>{stats.streak > 0 ? <><strong>{stats.streak}-day streak.</strong> Finish a quiz every day to keep it.</> : 'Finish a quiz today to start a streak.'}</span></p>
        </Panel>
        <section className="panel flex flex-col overflow-hidden !p-0">
          <div className="banner"><Element symbol="Dm" number={5} className="daily" />Daily mission</div>
          <div className="flex flex-1 flex-col items-start justify-between gap-4 p-5 pt-3">
            <p>Five mixed questions, new every day, with {DAILY_BONUS} bonus XP for finishing.</p>
            {stats.dailyDone ? <span className="badge easy !text-[15px]"><Check size={16} aria-hidden />Done for today</span> : <Link to="/quiz/daily" className="btn btn-primary">Start the mission</Link>}
          </div>
        </section>
      </div>
      <h2 className="panel-title !text-2xl">Subjects</h2>
      <QueryState query={subjects}>
        {(list) => (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((s) => {
              const done = s.chapters.filter((c) => c.bestScore !== null).length
              return (
                <article key={s.id} className="panel flex flex-col overflow-hidden !p-0">
                  <SubjectBanner id={s.id} name={s.name} count={s.chapters.length} />
                  <div className="flex flex-1 flex-col gap-3 p-5 pt-2">
                    <p className="flex-1">{s.blurb}</p>
                    <div><Meter percent={Math.round((done / s.chapters.length) * 100)} label={`${s.name} progress`} /><p className="hint mt-1">{done} of {s.chapters.length} {s.kind === 'paper' ? 'papers' : 'chapters'} tried</p></div>
                    <Link to={`/subjects/${s.id}`} className="btn self-start">Open {s.name}</Link>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </QueryState>
    </>
  )
}
