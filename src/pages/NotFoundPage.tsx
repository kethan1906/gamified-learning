import { Compass } from 'lucide-react'
import { Link } from 'react-router-dom'
import PublicHeader from '../components/layout/PublicHeader'
import { useTitle } from '../components/ui'

export default function NotFoundPage() {
  useTitle('No such page')
  return (
    <>
      <PublicHeader />
      <main className="shell py-16"><div className="mx-auto grid max-w-lg justify-items-center gap-4 text-center"><span className="mark large mixed"><Compass size={30} aria-hidden /></span><h1 className="page-title">No such page</h1><p className="soft">This address does not lead anywhere. The page may have moved, or the link has a typing mistake.</p><div className="flex flex-wrap justify-center gap-3"><Link to="/" className="btn btn-primary">Go to the start</Link><Link to="/learn" className="btn">Browse subjects</Link></div></div></main>
    </>
  )
}
