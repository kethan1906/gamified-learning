/** Everything for running the site. Each admin sees the parts they may use; the server checks every request again. */
import { lazy, Suspense } from 'react'
import { ShieldCheck } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import type { Permission, User } from '../../shared/types'
import { Loading, PageHeader, Segments, useTitle } from '../components/ui'
import { isAdmin, useMe } from '../hooks/useMe'

const Overview = lazy(() => import('../admin/Overview')), People = lazy(() => import('../admin/People').then((m) => ({ default: m.People }))), Activity = lazy(() => import('../admin/People').then((m) => ({ default: m.Activity })))
const Games = lazy(() => import('../admin/Games')), Questions = lazy(() => import('../admin/Questions')), Content = lazy(() => import('../admin/Content')), Team = lazy(() => import('../admin/Team'))
const TABS: [id: string, name: string, needs: Permission | 'super', page: React.ComponentType][] = [
  ['overview', 'Overview', 'analytics', Overview], ['people', 'People', 'users', People], ['games', 'Games', 'games', Games], ['questions', 'Questions', 'questions', Questions],
  ['content', 'Syllabus', 'content', Content], ['activity', 'Activity', 'analytics', Activity], ['team', 'Team', 'super', Team],
]
const open = (user: User) => TABS.filter(([, , needs]) => (needs === 'super' ? user.role === 'super_admin' : user.permissions.includes(needs)))

function Manage({ user }: { user: User }) {
  const [params, setParams] = useSearchParams(), tabs = open(user), at = tabs.find(([id]) => id === params.get('tab')) ?? tabs[0], Page = at?.[3]
  useTitle('Admin')
  return <>
    <header className="admin-head"><ShieldCheck size={26} aria-hidden /><div className="min-w-0 flex-1"><h1>Admin</h1><p>Changes here apply to everybody, and each one is written to the log.</p></div>{tabs.length > 1 && <Segments label="Section" value={at[0]} options={tabs.map(([id, name]) => [id, name] as const)} onChange={(id) => setParams({ tab: id }, { replace: true })} />}</header>
    {Page ? <Suspense fallback={<Loading />}><Page /></Suspense> : <p className="notice">Your admin account has no rights yet. Ask the super admin.</p>}
  </>
}

export default function AdminPage() {
  const { user } = useMe()
  return isAdmin(user) ? <Manage user={user} /> : <PageHeader title="Only for admins" intro="Your account does not have access to this page."><Link to="/home" className="btn btn-primary">To the dashboard</Link></PageHeader>
}
