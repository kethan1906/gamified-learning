import { Link } from 'react-router-dom'
import { BADGES, LEVELS } from '../../shared/progression'
import PublicHeader from '../components/layout/PublicHeader'

/** A pendulum and an orbiting electron: the hackathon prototype's physics backgrounds, as one comic panel. */
function HeroArt() {
  const ink = '#16213e'
  return (
    <svg viewBox="0 0 520 330" className="block w-full" role="img" aria-label="A swinging pendulum, an atom and a correct quiz answer">
      <rect width="520" height="330" fill="#cdb4ff" />
      <path d="M0 330V250L520 170V330Z" fill="#8fdcb7" stroke={ink} strokeWidth="4" />
      <path d="M60 42H200" stroke={ink} strokeWidth="10" strokeLinecap="round" />
      <g className="swing"><path d="M130 42V176" stroke={ink} strokeWidth="4" /><circle cx="130" cy="192" r="25" fill="#ffab9f" stroke={ink} strokeWidth="4" /></g>
      <g fill="none" stroke={ink} strokeWidth="4"><ellipse cx="372" cy="118" rx="98" ry="34" transform="rotate(-28 372 118)" /><ellipse cx="372" cy="118" rx="98" ry="34" transform="rotate(38 372 118)" /></g>
      <circle cx="372" cy="118" r="20" fill="#ffcb3d" stroke={ink} strokeWidth="4" />
      <g className="orbit"><circle cx="372" cy="30" r="10" fill="#2f6feb" stroke={ink} strokeWidth="4" /></g>
      <g transform="translate(196 226) rotate(-3)">
        <rect width="270" height="72" rx="14" fill="#fffdf6" stroke={ink} strokeWidth="4" />
        <circle cx="40" cy="36" r="17" fill="#8fdcb7" stroke={ink} strokeWidth="4" /><path d="M32 36l6 7 11-14" fill="none" stroke={ink} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <text x="74" y="46" fontFamily="'Bowlby One', sans-serif" fontSize="26" fill={ink}>F = ma</text><text x="202" y="45" fontFamily="'Bowlby One', sans-serif" fontSize="18" fill="#2f6feb">+10</text>
      </g>
    </svg>
  )
}

export default function LandingPage() {
  return (
    <>
      <PublicHeader />
      <main className="shell grid gap-8 pb-14 pt-8">
        <section className="grid items-center gap-8 lg:grid-cols-[5fr_6fr]">
          <div className="grid justify-items-start gap-5">
            <h1 className="font-display text-[clamp(32px,5.2vw,54px)] leading-[1.08]">Exam prep in bites, not in chunks</h1>
            <p className="max-w-[46ch] text-lg">Short chapter quizzes for NEET and JEE topics. Every answer is explained on the spot, and every right one earns XP.</p>
            <div className="flex flex-wrap gap-3"><Link to="/register" className="btn btn-primary">Start learning</Link><Link to="/login" className="btn">Sign in</Link></div>
          </div>
          <div className="panel overflow-hidden !p-0"><HeroArt /></div>
        </section>
        <section className="grid gap-6 md:grid-cols-3">
          <div className="panel"><h2 className="panel-title">Learn</h2><p className="mt-2">Physics, Chemistry, Biology and Mathematics. Read the key ideas, then climb from easy to hard questions.</p></div>
          <div className="panel"><h2 className="panel-title">Practise</h2><p className="mt-2">Mixed NEET papers, and a daily mission of five questions that keeps your streak alive.</p></div>
          <div className="panel"><h2 className="panel-title">Take a break</h2><p className="mt-2">Tic-tac-toe, a reaction test and sudoku, with your records saved.</p></div>
        </section>
        <section className="grid items-start gap-6 md:grid-cols-2">
          <div className="panel"><h2 className="panel-title mb-3">Five levels</h2>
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
