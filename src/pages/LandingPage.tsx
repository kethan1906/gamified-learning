import { Link } from 'react-router-dom'
import { BADGES, LEVELS } from '../../shared/progression'
import PublicHeader from '../components/layout/PublicHeader'

/** Ideas from the syllabus as element tiles, coloured by subject. Real elements carry their atomic number. */
const WALL: [symbol: string, name: string, subject: string, number?: number][] = [
  ['F', 'Force', 'physics'], ['Na', 'Sodium', 'chemistry', 11], ['\u03c0', 'Pi', 'mathematics'], ['DNA', 'Genes', 'biology'], ['\u03bb', 'Wave', 'physics'],
  ['C', 'Carbon', 'chemistry', 6], ['\u222b', 'Integral', 'mathematics'], ['ATP', 'Energy', 'biology'], ['\u03a9', 'Ohm', 'physics'], ['Fe', 'Iron', 'chemistry', 26],
  ['\u03b8', 'Angle', 'mathematics'], ['g', 'Gravity', 'physics'], ['+10', 'XP', 'reward'], ['pH', 'Acidity', 'chemistry'], ['RBC', 'Blood', 'biology'],
  ['RNA', 'Message', 'biology'], ['\u03a3', 'Sum', 'mathematics'], ['O', 'Oxygen', 'chemistry', 8], ['c', 'Light', 'physics'], ['x\u00b2', 'Square', 'mathematics'],
]

function TileWall() {
  return (
    <div className="wall" aria-hidden>
      {WALL.map(([symbol, name, subject, number]) => <div key={name} className={`element ${subject}`}>{number && <small>{number}</small>}{symbol}<span>{name}</span></div>)}
    </div>
  )
}

export default function LandingPage() {
  return (
    <>
      <PublicHeader />
      <main className="shell grid gap-14 pb-16 pt-12">
        <section className="grid items-center gap-12 lg:grid-cols-[1fr_1fr]">
          <div className="grid justify-items-start gap-5">
            <h1 className="page-title !text-[clamp(34px,5vw,60px)]">Chapter quizzes for JEE and NEET</h1>
            <p className="max-w-[46ch] text-lg">Play the physics and chemistry in the games, then check it here. Every answer is explained on the spot, and every right one earns quiz XP.</p>
            <div className="flex flex-wrap gap-3"><Link to="/register" state={{ from: '/home' }} className="btn btn-primary">Create an account</Link><Link to="/login" state={{ from: '/home' }} className="btn">Sign in</Link></div>
          </div>
          <TileWall />
        </section>
        <section className="grid gap-x-10 gap-y-7 md:grid-cols-3">
          <div><h2 className="panel-title">Learn</h2><p className="mt-2">Physics, Chemistry, Biology and Mathematics. Read the key ideas, then climb from easy to hard questions.</p></div>
          <div><h2 className="panel-title">Practise</h2><p className="mt-2">Mixed NEET papers, and a daily mission of five questions that keeps your streak alive.</p></div>
          <div><h2 className="panel-title">Take a break</h2><p className="mt-2">Tic-tac-toe, a reaction test and sudoku, with your records saved.</p></div>
        </section>
        <section className="grid items-start gap-6 md:grid-cols-2">
          <div className="panel"><h2 className="panel-title mb-3">Five quiz levels</h2>
            <ol className="grid gap-1.5">{LEVELS.map((l) => <li key={l.level} className="flex justify-between gap-3"><span><span className="tag mr-2">{l.level}</span>{l.name}</span><span className="soft tabular-nums">{l.xp} XP</span></li>)}</ol>
          </div>
          <div className="panel"><h2 className="panel-title mb-3">{BADGES.length} badges to earn</h2>
            <ul className="grid gap-1.5">{BADGES.map((b) => <li key={b.id}><strong>{b.name}</strong> <span className="soft">{b.how}</span></li>)}</ul>
          </div>
        </section>
      </main>
    </>
  )
}
