import * as Popover from '@radix-ui/react-popover'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../../lib/api'

export default function NotificationBell() {
  const client = useQueryClient()
  const { data = [] } = useQuery({ queryKey: ['notifications'], queryFn: api.notifications })
  const markRead = useMutation({ mutationFn: api.readNotifications, onSuccess: () => client.invalidateQueries({ queryKey: ['notifications'] }) })
  const unread = data.filter((n) => !n.read).length
  // Marked as read on closing, so new items stay highlighted while the list is open.
  return (
    <Popover.Root onOpenChange={(open) => { if (!open && unread) markRead.mutate() }}>
      <Popover.Trigger className="chip relative !w-10 justify-center !px-0" aria-label={`Notifications, ${unread} unread`}><Bell size={18} aria-hidden />{unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-xs font-bold text-white">{unread}</span>}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content sideOffset={10} align="end" collisionPadding={12} className="panel z-30 w-[min(360px,92vw)] !p-4 !shadow-[var(--shadow-2)]">
          <h2 className="panel-title mb-2">Notifications</h2>
          {data.length === 0 ? <p className="soft">Badges and level-ups will appear here.</p> : (
            <ul className="max-h-[340px] overflow-y-auto">
              {data.map((n) => (
                <li key={n.id} className="rule py-2.5 first:border-0">
                  <Popover.Close asChild><Link to={n.link ?? '/profile'} className="font-bold no-underline hover:underline">{!n.read && <span className="badge brand mr-2">New</span>}{n.title}</Link></Popover.Close>
                  <div className="hint">{n.message}</div>
                </li>
              ))}
            </ul>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
