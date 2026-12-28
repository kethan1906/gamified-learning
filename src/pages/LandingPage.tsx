import { Link } from 'react-router-dom'
import { gameById, LIVE } from '../../shared/games'
import { SUBJECT_NAMES, topicById, UNITS } from '../../shared/syllabus'
import PublicHeader from '../components/layout/PublicHeader'
import { cover } from '../topic/covers'

const SUBJECTS = ['physics', 'chemistry', 'mathematics', 'biology'] as const
const SHOWN = ['orbit', 'cell', 'circuit', 'molecule', 'heart', 'slope']

export default function LandingPage() {
  const topics = UNITS.reduce((n, u) => n + u.topics.length, 0)
  return (
    <>
      <PublicHeader />
      <main className="shell grid gap-16 pb-16 pt-8">
        <section className="grid gap-7">
          <h1 className="page-title max-w-[13ch]">Learn it by playing it</h1>
          <div className="flex flex-wrap items-end justify-between gap-6"><p className="max-w-[52ch] text-lg">JEEVERSE teaches JEE and NEET topics as 3D games. You calculate the launch, the circuit or the cross yourself, and then watch it happen.</p><div className="flex flex-wrap gap-3"><Link to="/games" className="btn btn-primary">Play now, no account</Link><Link to="/register" state={{ from: '/home' }} className="btn">Create an account</Link></div></div>
          <div className="mosaic">{SHOWN.map((id) => { const g = gameById.get(id)!, unit = topicById.get(g.topic)!.unit; return <Link key={id} to={`/play/${id}`} className={`tile ${unit.subject}`}><img src={cover(id)} alt="" width="640" height="400" /><span className="tile-text"><strong>{g.name}</strong><span>{unit.name}</span></span></Link> })}</div>
        </section>
        <section className="grid gap-x-12 gap-y-8 md:grid-cols-2">
          <div><h2 className="panel-title">The whole syllabus, mapped</h2><p className="mt-2">{UNITS.length} units and {topics} topics from the official JEE Main and NEET documents. Every unit has key ideas and practice. {Object.keys(LIVE).length} topics have a game so far, and the map shows which.</p></div>
          <div><h2 className="panel-title">Play against friends</h2><p className="mt-2">Run to the right answer in a shared 3D arena, or solve the same game level side by side. Rooms, teams, classrooms and a weekly cup.</p></div>
          <div><h2 className="panel-title">Mocks with the real marking</h2><p className="mt-2">75 questions for JEE and 180 for NEET, with a clock, a question palette and marks per subject. Every question has a solution.</p></div>
          <div><h2 className="panel-title">Mistakes that come back</h2><p className="mt-2">A question you miss returns after 1, 3, 7, 16 and 35 days, until you know it.</p></div>
        </section>
        <section><h2 className="panel-title mb-4">Pick a subject</h2><div className="flex flex-wrap gap-3">{SUBJECTS.map((s) => <Link key={s} to="/learn" className={`subject-pill ${s}`}>{SUBJECT_NAMES[s]}</Link>)}</div></section>
      </main>
    </>
  )
}
