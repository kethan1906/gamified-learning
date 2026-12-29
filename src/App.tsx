import { lazy, Suspense } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import AppLayout from './components/layout/AppLayout'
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
const ChapterPage = lazy(() => import('./pages/ChapterPage'))
const JeeversePage = lazy(() => import('./pages/JeeversePage'))
const GamesPage = lazy(() => import('./pages/GamesPage'))
const BreakPage = lazy(() => import('./pages/BreakPage'))
const LearnPage = lazy(() => import('./pages/LearnPage'))
const UnitPage = lazy(() => import('./pages/UnitPage'))
const TopicPage = lazy(() => import('./pages/TopicPage'))
const ClassroomsPage = lazy(() => import('./pages/ClassroomsPage'))
const ClassroomPage = lazy(() => import('./pages/ClassroomPage'))
const TestsPage = lazy(() => import('./pages/TestsPage'))
const PaperPage = lazy(() => import('./pages/PaperPage'))
const RevisePage = lazy(() => import('./pages/RevisePage'))
const MultiplayerPage = lazy(() => import('./pages/MultiplayerPage'))
const CupPage = lazy(() => import('./pages/CupPage'))
const AdminPage = lazy(() => import('./pages/AdminPage'))
const PlayPage = lazy(() => import('./pages/PlayPage'))
const LeaderboardPage = lazy(() => import('./pages/LeaderboardPage'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
const QuizPage = lazy(() => import('./pages/QuizPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))

function RequireUser() {
  const session = useSession()
  const { pathname, search } = useLocation()
  if (session.isPending) return <Loading />
  if (session.isError) return <div className="shell py-10"><ErrorNotice error={session.error} onRetry={() => session.refetch()} /></div>
  return session.data ? <AppLayout /> : <Navigate to="/login" replace state={{ from: pathname + search }} />
}

/** Pages that guests may see too. They get the short header. */
function Anyone() {
  const session = useSession()
  if (session.isPending) return <Loading />
  return session.data ? <AppLayout /> : <><PublicHeader /><main className="shell grid gap-6 pb-14 pt-5"><Suspense fallback={<Loading />}><Outlet /></Suspense></main></>
}

function GuestOnly() {
  const session = useSession()
  const { state } = useLocation()
  if (session.isPending) return <Loading />
  return session.data ? <Navigate to={state?.from ?? '/home'} replace /> : <Suspense fallback={<Loading />}><Outlet /></Suspense>
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Suspense fallback={<Loading />}><JeeversePage /></Suspense>} />
      <Route path="/play/:id" element={<Suspense fallback={<Loading />}><PlayPage /></Suspense>} />
      <Route path="/quizzes" element={<LandingPage />} />
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>
      <Route element={<Anyone />}>
        <Route path="/games" element={<GamesPage />} />
        <Route path="/learn" element={<LearnPage />} />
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
