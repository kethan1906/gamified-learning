import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Coins } from 'lucide-react'
import { toast } from 'sonner'
import { AVATAR_COLORS, AVATAR_HATS, COIN_RATE, readAvatar } from '../../shared/progression'
import { useMe } from '../hooks/useMe'
import { api } from '../lib/api'
import { Button, Panel, QueryState } from './ui'
import Avatar from './ui/Avatar'

export default function AvatarShop() {
  const { user } = useMe(), client = useQueryClient(), shop = useQuery({ queryKey: ['shop'], queryFn: api.shop }), now = readAvatar(user.avatar), [look, setLook] = useState({ color: now.color.id as string, hat: now.hat.id as string }), wanted = `${look.color}:${look.hat}`
  const wear = useMutation({ mutationFn: () => api.wear(wanted), onSuccess: (me) => { client.setQueryData(['me'], me); void client.invalidateQueries({ queryKey: ['shop'] }); toast.success('Looking good') }, onError: (e) => toast.error(e.message) })
  return (
    <Panel title="Your figure"><QueryState query={shop}>{({ coins, owned }) => {
      const has = (key: string, price: number) => !price || owned.includes(key), color = AVATAR_COLORS.find((c) => c.id === look.color)!, hat = AVATAR_HATS.find((h) => h.id === look.hat)!, price = (has(`color:${color.id}`, color.coins) ? 0 : color.coins) + (has(`hat:${hat.id}`, hat.coins) ? 0 : hat.coins)
      return <div className="grid items-center gap-6 sm:grid-cols-[auto_1fr]"><div className="grid justify-items-center gap-3"><Avatar value={wanted} size={130} /><span className="flex items-center gap-1.5 font-bold"><Coins size={18} aria-hidden />{coins} coin{coins === 1 ? '' : 's'}</span></div>
        <div className="grid gap-4"><div className="flex flex-wrap gap-2" role="group" aria-label="Colour">{AVATAR_COLORS.map((c) => <button key={c.id} type="button" className="toggle" aria-pressed={look.color === c.id} onClick={() => setLook({ ...look, color: c.id })}><i className="h-5 w-5 rounded-full border border-[var(--field-line)]" style={{ background: c.color }} />{has(`color:${c.id}`, c.coins) ? c.id[0].toUpperCase() + c.id.slice(1) : `${c.coins} coins`}</button>)}</div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Hat">{AVATAR_HATS.map((h) => <button key={h.id} type="button" className="toggle" aria-pressed={look.hat === h.id} onClick={() => setLook({ ...look, hat: h.id })}>{h.name}{!has(`hat:${h.id}`, h.coins) && `, ${h.coins} coins`}</button>)}</div>
          <div className="flex flex-wrap items-center gap-3"><Button variant="primary" busy={wear.isPending} disabled={wanted === user.avatar || price > coins} onClick={() => wear.mutate()}>{price ? `Buy and wear for ${price} coins` : 'Wear this'}</Button><span className="hint">{price > coins ? `You need ${price - coins} more. ` : ''}Every {COIN_RATE} XP earns one coin.</span></div></div></div>
    }}</QueryState></Panel>
  )
}
