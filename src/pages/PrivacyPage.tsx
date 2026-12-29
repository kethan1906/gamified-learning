/** What JEEVERSE knows about somebody, in plain words. When the site starts to store or send something new, it has to be added here. */
import { Link } from 'react-router-dom'
import { PageHeader, Panel } from '../components/ui'
import { useSignInOptions } from './AuthPages'

const PARTS: [title: string, lines: string[]][] = [
  ['What is stored', ['Your name, email, exam, class and daily goal.', 'Your password as a hash, which cannot be turned back into the password. If you sign in with Google: the number Google uses for your account, and no password of yours.', 'What you do here: answers, test papers, game results, topics you opened, XP, badges, friends, classrooms and matches.', 'The questions you ask the doubt helper, with the answers. You can clear them on the page where you asked.', 'Mistakes you report in a question or a game.']],
  ['Who can see it', ['Other students see your name, avatar, level, XP and match results. You can take yourself off the leaderboard in Settings.', 'A teacher sees your progress only after you join the classroom, and no longer once you leave it.', 'The people who run JEEVERSE see your name, email, role, XP and when you last studied. The admin pages do not show what you ask the doubt helper.', 'There are no advertisements, and nothing is sold.']],
  ['Who else handles it', ['The site runs on Render and its database on Neon. Both keep the data for JEEVERSE.', 'A doubt is sent to an AI service, Groq, with matching notes and, for a follow-up, your last two questions there. Your name and email are not sent. Do not write private things in a doubt.', 'If you forget your password, the email with the link goes out through Gmail. If you choose “Continue with Google”, Google learns that you signed in here.', 'A lesson may contain a YouTube video. YouTube is contacted only on the pages that show one.']],
  ['On your device', ['One cookie keeps you signed in for up to 30 days. Another lives for ten minutes while you sign in with Google.', 'Your browser also keeps your theme, scores of games played without an account, and answers of a test that have not reached the server yet.', 'There are no cookies for tracking.']],
  ['Taking your data away', ['In Settings you can clear your progress or delete your account. Deleting removes your name, email, answers, scores, doubts and friends at once. Classrooms you made are deleted too.', 'Backup copies of the database are kept for a while in case something breaks, and are removed later by hand. If an admin once changed your account, the log of admin changes keeps your name.']],
  ['If you are under 18', ['Ask a parent or guardian before you make an account, and show them this page.']],
]
export default function PrivacyPage() {
  const contact = useSignInOptions()?.contact
  return (
    <div className="mx-auto grid w-full max-w-[820px] gap-6">
      <PageHeader title="Privacy" intro="What JEEVERSE keeps about you, who can see it, and how to remove it. Last changed on 29 December 2026." />
      {PARTS.map(([title, lines]) => <Panel key={title} title={title}><ul className="grid list-disc gap-2.5 pl-5">{lines.map((l) => <li key={l}>{l}</li>)}</ul></Panel>)}
      <Panel title="Questions"><p>{contact ? <>Write to <a className="link" href={`mailto:${contact}`}>{contact}</a>.</> : 'Ask the person or teacher who gave you the address of this site.'} Your own data is under <Link className="link" to="/settings">Settings</Link>.</p></Panel>
    </div>
  )
}
