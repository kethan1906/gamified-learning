/** What JEEVERSE is, for somebody who has never seen it. Every number on it is counted from the syllabus and the games. */
import { ArrowRight, Check, MessageCircleQuestion, Swords, Trophy, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { infoById, LIVE, TOPIC_LIST } from '../../shared/games/catalogue'
import { BADGES } from '../../shared/progression'
import { SUBJECT_NAMES, UNITS, type SubjectId } from '../../shared/syllabus'
import Footer from '../components/layout/Footer'
import PublicHeader from '../components/layout/PublicHeader'
import LaunchDemo from '../components/LaunchDemo'
import { Element, SubjectMark, symbolOf, useTitle } from '../components/ui'
import Logo from '../components/ui/Logo'
import { cover } from '../topic/covers'

const SUBJECTS: [SubjectId, string, string][] = [['physics', 'slits', 'Launch, tune, balance and trace: from kinematics to modern physics.'], ['chemistry', 'depot', 'Build molecules, run reactions and titrate, without a broken flask.'], ['mathematics', 'warp', 'Bend planes, cross lines and follow slopes until they make sense.']]
const STEPS = [['Set the values', 'Each game asks one question from the syllabus. You work out the angle, the mass or the reagent.'], ['Watch it happen', 'The 3D scene runs your numbers. A wrong value misses, spills or falls, and you can see by how much.'], ['See the working', 'The solution uses your own numbers. Then five levels take you from a first try to exam difficulty.']]
const FACTS = ['Mocks in the pattern of JEE Main and NEET, with negative marking', 'Missed questions return after 1, 3, 7, 16 and 35 days', 'Classrooms with set work and a report for each student']
const count = (s: SubjectId) => { const topics = UNITS.filter((u) => u.subject === s).flatMap((u) => u.topics); return { topics: topics.length, live: topics.filter((t) => LIVE[t.id]).length } }

export default function LandingPage() {
  useTitle('Learn JEE and NEET by playing')
  const bio = count('biology')
  return (
    <>
      <PublicHeader />
      <main>
        <section className="shell grid items-center gap-x-14 gap-y-10 pb-20 pt-8 lg:grid-cols-[1fr_1.06fr] lg:pt-14">
          <div className="grid justify-items-start gap-6">
            <h1 className="max-w-[12ch] text-[clamp(40px,6.2vw,70px)] font-extrabold leading-[1.02] tracking-[-.042em]">JEE topics you can play</h1>
            <p className="soft max-w-[46ch] text-[19px]">JEEVERSE turns Physics, Chemistry and Mathematics into short 3D games. Set the values, watch what they do, and learn from the working.</p>
            <div className="flex flex-wrap gap-3"><Link to="/register" state={{ from: '/home' }} className="btn btn-primary btn-large max-sm:flex-1 max-sm:!px-3">Get started</Link><Link to="/learn" className="btn btn-large whitespace-nowrap max-sm:flex-1 max-sm:!px-3">Explore subjects</Link></div>
            <p className="hint">Free, and playable without an account.</p>
          </div>
          <LaunchDemo />
        </section>

        <section className="border-y border-[var(--hair)] bg-surface py-16"><div className="shell grid gap-8">
          <div className="grid gap-2"><h2 className="section-title">A game for every topic of JEE Main</h2><p className="soft max-w-[62ch]">{TOPIC_LIST.length} topic games follow the official syllabus, chapter by chapter.</p></div>
          <ul className="grid gap-5 md:grid-cols-3">{SUBJECTS.map(([s, game, text]) => { const n = count(s); return <li key={s}><Link to={`/learn?subject=${s}`} className={`tile h-full ${s}`}><img src={cover(game)} alt={`${infoById.get(game)!.name}, a ${SUBJECT_NAMES[s].toLowerCase()} game`} width="640" height="360" /><span className="grid content-start gap-3 p-5"><span className="flex items-center gap-3"><SubjectMark subject={s} /><span><strong className="block text-xl tracking-tight">{SUBJECT_NAMES[s]}</strong><span className="hint">{n.topics} topics, {n.live === n.topics ? 'all with a game' : `${n.live} with a game`}</span></span></span><span className="soft">{text}</span></span></Link></li> })}</ul>
          <p className="soft flex flex-wrap items-center gap-3"><SubjectMark subject="biology" size="small" />Preparing for NEET? All {bio.topics} Biology topics have notes and practice, and {bio.live} have a game so far.</p>
        </div></section>

        <section className="shell grid items-center gap-x-14 gap-y-10 py-20 lg:grid-cols-[1fr_1.25fr]">
          <div className="grid gap-8"><h2 className="section-title">How a game teaches</h2><ol className="grid gap-6">{STEPS.map(([title, text], i) => <li key={title} className="grid grid-cols-[40px_1fr] gap-4"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--brand-tint)] font-bold text-[var(--brand-ink)]">{i + 1}</span><div><h3 className="text-[19px] font-bold">{title}</h3><p className="soft mt-1">{text}</p></div></li>)}</ol></div>
          <img src="/shots/play.webp" alt="A solved level of Mirror Theatre: the candle, its image on the screen, and the working beside them" width="1280" height="760" loading="lazy" className="w-full rounded-[var(--r-l)] shadow-[var(--shadow-2)]" />
        </section>

        <section className="border-y border-[var(--hair)] bg-surface py-20"><div className="shell grid items-center gap-x-14 gap-y-10 lg:grid-cols-[1.1fr_1fr]">
          <figure className="panel grid gap-5 !bg-[var(--paper)] max-lg:order-2">
            <div className="thread"><p className="ask-me">Why does a skater spin faster with her arms pulled in?</p><div className="answer"><Logo size={34} /><div className="rich"><p>No outside torque acts on her, so her angular momentum stays the same:</p><p className="formula">I₁ω₁ = I₂ω₂</p><p>With the arms in, more mass is near the axis. I gets smaller, so ω has to grow.</p></div></div></div>
            <figcaption className="hint rule pt-3">An example of a question and its answer.</figcaption>
          </figure>
          <div className="grid justify-items-start gap-5"><span className="mark large mixed"><MessageCircleQuestion size={30} aria-hidden /></span><h2 className="section-title">Stuck? Ask</h2><p className="soft max-w-[50ch] text-[17.5px]">Type a doubt the way you would ask a friend. The assistant looks through JEEVERSE’s own notes first, then explains it, solves it step by step, or gives you just a hint.</p><ul className="grid gap-2.5">{FACTS.map((f) => <li key={f} className="flex gap-3"><Check size={20} className="mt-0.5 shrink-0 text-[var(--good)]" aria-hidden />{f}</li>)}</ul></div>
        </div></section>

        <section className="shell grid items-center gap-x-14 gap-y-10 py-20 lg:grid-cols-[1fr_1.1fr]">
          <div className="grid gap-6"><h2 className="section-title">Progress you can see, rivals you can meet</h2><ul className="grid gap-5">{([[Zap, 'XP for solving, not for clicking', 'The server checks every move and pays once for each level.'], [Trophy, 'A cup every week', 'Five rounds of one game, the same for everybody, and one table.'], [Swords, 'Live duels', 'Meet a friend by code or a stranger by rating, alone or in teams.']] as const).map(([Icon, title, text]) => <li key={title} className="grid grid-cols-[44px_1fr] gap-4"><span className="mark mixed"><Icon size={22} aria-hidden /></span><div><h3 className="text-[18px] font-bold">{title}</h3><p className="soft">{text}</p></div></li>)}</ul></div>
          <div className="panel grid gap-5 !p-7"><h3 className="panel-title">Badges to earn</h3><ul className="grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-4">{BADGES.slice(0, 12).map((b, i) => <li key={b.id} className="grid content-start justify-items-center gap-2 text-center text-[14px] font-semibold leading-tight"><Element symbol={symbolOf(b.name)} number={i + 1} className={['physics', 'chemistry', 'mathematics', 'reward'][i % 4]} />{b.name}</li>)}</ul></div>
        </section>

        <section className="shell pb-20"><div className="grid justify-items-start gap-6 rounded-[var(--r-xl)] p-[clamp(28px,5vw,60px)] text-white" style={{ background: 'var(--highlight)' }}><h2 className="section-title max-w-[20ch]">Start with one topic you find hard</h2><p className="max-w-[52ch] text-[17.5px] opacity-95">Search for it, play its first level, and see whether it makes more sense than it did ten minutes ago.</p><div className="flex flex-wrap gap-3"><Link to="/register" state={{ from: '/home' }} className="btn btn-pop btn-large">Get started</Link><Link to="/games" className="btn btn-ghost btn-large">Play without an account<ArrowRight size={18} aria-hidden /></Link></div></div></section>
      </main>
      <Footer />
    </>
  )
}
