import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import clsx from 'clsx'
import { AnimatePresence, motion, MotionConfig } from 'framer-motion'
import { Check, X } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { BADGES } from '../../shared/progression'
import type { AnswerResult, Attempt, QuizResult } from '../../shared/types'
import { Button, Meter, Panel, QueryState, useTitle } from '../components/ui'
import ScoreRing from '../components/ui/ScoreRing'
import { api } from '../lib/api'

const KEYS = ['A', 'B', 'C', 'D']

const exitFor = (attempt: Attempt) => (attempt.subjectId ? { to: `/subjects/${attempt.subjectId}`, label: 'Back to the subject' } : { to: '/home', label: 'Back to the dashboard' })

function Results({ attempt, answers, result, onRetry }: { attempt: Attempt; answers: Record<string, AnswerResult>; result: QuizResult; onRetry: () => void }) {
  const share = result.score / result.total
  const exit = exitFor(attempt)
  const missed = attempt.questions.filter((q) => !answers[q.id].correct)
  return (
    <>
      <Panel className="grid gap-4 text-center">
        <h1 className="page-title">{share === 1 ? 'Perfect!' : share >= 0.6 ? 'Nice work!' : 'Good practice!'}</h1>
        <ScoreRing share={share}>
          <span className="soft">You scored</span>
          <span className="text-[44px] font-semibold leading-none tracking-[-0.04em]">{result.score}/{result.total}</span>
          <span className="badge xp justify-self-center">+{result.xp} XP</span>
        </ScoreRing>
        <div className="grid justify-items-center gap-2">
          {result.levelUp && <p className="caption"><strong>Level up!</strong> You are now a {result.levelUp}.</p>}
          {result.newBadges.map((id) => { const badge = BADGES.find((b) => b.id === id)!; return <p key={id} className="caption"><strong>New badge: {badge.name}.</strong> {badge.how}.</p> })}
          {result.bonus > 0 && <p>Includes {result.bonus} bonus XP for the daily mission.</p>}
          {result.xp === 0 && <p className="soft">XP is paid once per question, the first time you get it right.</p>}
          <p className="soft">Streak: {result.streak} day{result.streak === 1 ? '' : 's'}</p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          {attempt.kind !== 'daily' && <Button onClick={onRetry}>Try again</Button>}
          <Link to={exit.to} className="btn btn-primary">{exit.label}</Link>
        </div>
      </Panel>
      {missed.length > 0 && (
        <Panel title="Look at these again">
          <ul>
            {missed.map((q) => {
              const a = answers[q.id]
              return <li key={q.id} className="rule grid gap-1 py-4 first:border-0 first:pt-0"><strong>{q.prompt}</strong><span className="text-[var(--bad)]">You chose: {q.options[a.choice]}</span><span className="text-[var(--good)]">Correct: {q.options[a.correctIndex]}</span><span>{a.explanation}</span></li>
            })}
          </ul>
        </Panel>
      )}
    </>
  )
}

function Player({ attempt, onRetry }: { attempt: Attempt; onRetry: () => void }) {
  const client = useQueryClient()
  const [answers, setAnswers] = useState(attempt.answers)
  // Resuming starts at the first unanswered question.
  const [index, setIndex] = useState(() => Math.max(0, attempt.questions.findIndex((q) => !attempt.answers[q.id])))
  const [result, setResult] = useState<QuizResult | null>(null)
  const [showResults, setShowResults] = useState(false)
  const nextButton = useRef<HTMLButtonElement>(null)

  const question = attempt.questions[index]
  const answer = answers[question.id]
  const submit = useMutation({
    mutationFn: (choice: number) => api.answer(attempt.id, question.id, choice),
    onSuccess: (data) => {
      setAnswers((all) => ({ ...all, [question.id]: data.answer }))
      if (!data.result) return
      setResult(data.result)
      ;['me', 'subjects', 'chapter', 'progress', 'leaderboard', 'notifications'].forEach((key) => client.invalidateQueries({ queryKey: [key] }))
    },
    onError: (error) => toast.error(error.message),
  })
  const canAnswer = !answer && !submit.isPending
  const choose = (choice: number) => { if (canAnswer) submit.mutate(choice) }

  useEffect(() => { if (answer) nextButton.current?.focus({ preventScroll: true }) }, [answer])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const choice = KEYS.indexOf(e.key.toUpperCase())
      if (choice >= 0 && !e.ctrlKey && !e.metaKey && !e.altKey) choose(choice)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useTitle(attempt.title)
  if (showResults && result) return <Results attempt={attempt} answers={answers} result={result} onRetry={onRetry} />

  const answered = Object.keys(answers).length
  const isLast = index === attempt.questions.length - 1
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="page-title !text-2xl">{attempt.title}</h1><Link to={exitFor(attempt).to} className="link">Save and leave</Link></div>
      <div className="grid gap-1"><Meter percent={Math.round((answered / attempt.questions.length) * 100)} label="Quiz progress" /><p className="hint">Question {index + 1} of {attempt.questions.length}</p></div>
      <AnimatePresence mode="wait">
        <motion.section key={question.id} className="panel grid gap-4" initial={{ x: 36, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -36, opacity: 0 }} transition={{ duration: 0.16 }}>
          <div className="flex flex-wrap gap-2"><span className={clsx('badge capitalize', question.difficulty)}>{question.difficulty}</span><span className="badge">{question.subject}</span></div>
          <h2 className="text-[22px] font-medium leading-snug">{question.prompt}</h2>
          <div className="grid gap-3">
            {question.options.map((option, i) => {
              const right = answer?.correctIndex === i
              const wrong = answer?.choice === i && !right
              return (
                <button key={option} type="button" className={clsx('option', right && 'right', wrong && 'wrong')} disabled={!canAnswer} onClick={() => choose(i)}>
                  <span className="key">{right ? <Check size={18} aria-label="Correct answer" /> : wrong ? <X size={18} aria-label="Your answer, wrong" /> : KEYS[i]}</span>{option}
                </button>
              )
            })}
          </div>
          <div aria-live="polite">
            {answer && (
              <div className="grid gap-4">
                <div className="explain"><strong className="text-lg font-semibold">{answer.correct ? 'Correct!' : 'Not quite.'}</strong>{answer.xp > 0 && <span className="badge xp ml-2.5">+{answer.xp} XP</span>}<p className="mt-1">{answer.explanation}</p></div>
                <button ref={nextButton} type="button" className="btn btn-primary justify-self-end" onClick={() => (isLast ? setShowResults(true) : setIndex(index + 1))}>{isLast ? 'See results' : 'Next question'}</button>
              </div>
            )}
          </div>
        </motion.section>
      </AnimatePresence>
      {!answer && <p className="hint max-sm:hidden">You can also press A, B, C or D.</p>}
    </div>
  )
}

function Quiz() {
  const { id = '' } = useParams()
  const [round, setRound] = useState(0)
  // Starting returns the open attempt if there is one, so repeating the request is safe.
  const attempt = useQuery({ queryKey: ['attempt', id, round], queryFn: () => api.startQuiz(id), staleTime: Infinity, gcTime: 0, refetchOnWindowFocus: false })
  return <QueryState query={attempt}>{(data) => <Player key={data.id} attempt={data} onRetry={() => setRound(round + 1)} />}</QueryState>
}

/** People who ask their device for less motion get none here either. */
export default function QuizPage() { return <MotionConfig reducedMotion="user"><Quiz /></MotionConfig> }
