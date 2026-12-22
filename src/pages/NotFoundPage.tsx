import { Link } from 'react-router-dom'
import PublicHeader from '../components/layout/PublicHeader'

export default function NotFoundPage() {
  return (
    <>
      <PublicHeader />
      <main className="shell py-12"><div className="panel mx-auto grid max-w-lg justify-items-start gap-4"><h1 className="page-title">No such page</h1><p>This address does not lead anywhere.</p><Link to="/" className="btn btn-primary">Back to the start</Link></div></main>
    </>
  )
}
