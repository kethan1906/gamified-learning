import { lazy, Suspense, useEffect, useRef } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import AppLayout from './components/layout/AppLayout'
import Footer from './components/layout/Footer'
import PublicHeader from './components/layout/PublicHeader'
import { ErrorNotice, Loading } from './components/ui'
import { useSession } from './hooks/useMe'
import HomePage from './pages/HomePage'
import LandingPage from './pages/LandingPage'
import NotFoundPage from './pages/NotFoundPage'
import SubjectPage from './pages/SubjectPage'

// Loaded when first opened, so the first page stays small.
const LoginPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.LoginPage })))
const RegisterPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.RegisterPage })))
const ForgotPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.ForgotPage })))
const ResetPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.ResetPage })))
const ChapterPage = lazy(() => import('./pages/ChapterPage'))
const GamesPage = lazy(() => import('./pages/GamesPage'))
const BreakPage = lazy(() => import('./pages/BreakPage'))
const LearnPage = lazy(() => import('./pages/LearnPage'))
const UnitPage = lazy(() => import('./pages/UnitPage'))
const TopicPage = lazy(() => import('./pages/TopicPage'))
const ClassroomsPage = lazy(() => import('./pages/ClassroomsPage'))
const ClassroomPage = lazy(() => import('./pages/ClassroomPage'))
const TestsPage = lazy(() => import('./pages/TestsPage'))
const PaperPage = lazy(() => import('./pages/PaperPage'))
const AskPage = lazy(() => import('./pages/AskPage'))
const RevisePage = lazy(() => import('./pages/RevisePage'))
const MultiplayerPage = lazy(() => import('./pages/MultiplayerPage'))
const CupPage = lazy(() => import('./pages/CupPage'))
const AdminPage = lazy(() => import('./pages/AdminPage'))
const PlayPage = lazy(() => import('./pages/PlayPage'))
const LeaderboardPage = lazy(() => import('./pages/LeaderboardPage'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
const QuizPage = lazy(() => import('./pages/QuizPage'))
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))

function RequireUser() {
  const session = useSession()
  const { pathname, search } = useLocation()
  if (session.isPending) return <div className="shell py-10"><Loading /></div>
  if (session.isError) return <div className="shell py-10"><ErrorNotice error={session.error} onRetry={() => session.refetch()} /></div>
  return session.data ? <AppLayout /> : <Navigate to="/login" replace state={{ from: pathname + search }} />
}

/** Pages that guests may see too. They get the short header. */
function Anyone() {
  const session = useSession()
  if (session.isPending) return <div className="shell py-10"><Loading /></div>
  return session.data ? <AppLayout /> : <><PublicHeader /><main className="shell grid grid-cols-[minmax(0,1fr)] gap-6 pb-16 pt-5"><Suspense fallback={<Loading />}><Outlet /></Suspense></main><Footer /></>
}

function GuestOnly() {
  const session = useSession()
  const { state } = useLocation()
  if (session.isPending) return <div className="shell py-10"><Loading /></div>
  return session.data ? <Navigate to={state?.from ?? '/home'} replace /> : <Suspense fallback={<Loading />}><Outlet /></Suspense>
}

/** While a game downloads: its own colour instead of a white page. */
const Full = ({ children }: { children: React.ReactNode }) => <Suspense fallback={<div className="grid min-h-dvh place-items-center bg-[#0b0f20]" role="status"><span className="spinner" /><span className="sr-only">Loading</span></div>}>{children}</Suspense>

/** Visitors see what JEEVERSE is, students go to their dashboard. Links such as /?game=velocity still open that game. */
function Start() {
  const session = useSession(), { search } = useLocation()
  const game = new URLSearchParams(search).get('game')
  if (game) return <Navigate to={`/play/${encodeURIComponent(game)}`} replace />
  if (session.isPending) return <div className="shell py-10"><Loading /></div>
  return session.data ? <Navigate to="/home" replace /> : <LandingPage />
}

/**
 * After a move to another page the focus goes to its heading. Without this a screen reader says nothing, and the Tab key
 * goes on from a link that is gone. A field that a page focuses by itself keeps the focus.
 */
function useHeadingFocus() {
  const { pathname } = useLocation(), last = useRef(pathname)
  useEffect(() => {
    if (last.current === pathname) return
    last.current = pathname
    let tries = 0
    const old = document.querySelector('h1'), timer = setInterval(() => {
      const h = document.querySelector('h1'), here = document.activeElement
      if (++tries > 60) return clearInterval(timer)
      if (!h || (h === old && tries < 8)) return
      clearInterval(timer)
      if (here && /^(INPUT|TEXTAREA|SELECT)$/.test(here.tagName)) return
      h.tabIndex = -1; h.focus({ preventScroll: true })
    }, 50)
    return () => clearInterval(timer)
  }, [pathname])
}

export default function App() {
  useHeadingFocus()
  return (
    <Routes>
      <Route path="/" element={<Start />} />
      <Route path="/missions" element={<Navigate to="/games" replace />} />
      <Route path="/play/:id" element={<Full><PlayPage /></Full>} />
      <Route path="/quizzes" element={<LandingPage />} />
      <Route path="/forgot-password" element={<Suspense fallback={<Loading />}><ForgotPage /></Suspense>} />
      <Route path="/reset-password" element={<Suspense fallback={<Loading />}><ResetPage /></Suspense>} />
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>
      <Route element={<Anyone />}>
        <Route path="/games" element={<GamesPage />} />
        <Route path="/learn" element={<LearnPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
      </Route>
      <Route element={<RequireUser />}>
        <Route path="/home" element={<HomePage />} />
        <Route path="/subjects/:id" element={<SubjectPage />} />
        <Route path="/chapters/:id" element={<ChapterPage />} />
        <Route path="/quiz/:id" element={<QuizPage />} />
        <Route path="/learn/:id" element={<UnitPage />} />
        <Route path="/topic/:id" element={<TopicPage />} />
        <Route path="/classrooms" element={<ClassroomsPage />} />
        <Route path="/classrooms/:id" element={<ClassroomPage />} />
        <Route path="/tests" element={<TestsPage />} />
        <Route path="/paper/:id" element={<PaperPage />} />
        <Route path="/revise" element={<RevisePage />} />
        <Route path="/ask" element={<AskPage />} />
        <Route path="/multiplayer" element={<MultiplayerPage />} />
        <Route path="/cup" element={<CupPage />} />
        <Route path="/break" element={<BreakPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
