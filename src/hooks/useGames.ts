import { useEffect, useMemo } from 'react'
import type { GameProgress, Learning } from '../../shared/types'
import { connect, missionGames, useSave } from '../jeeverse/core/save'
import { useStore } from '../jeeverse/core/store'
import { guest, guestGames } from '../topic/progress'
import { useSession } from './useMe'

let joined: number | null | undefined
/** The student's best scores in every game: from the account, or from this device for guests. */
export const useGames = (learning?: Learning): GameProgress[] => {
  const session = useSession(), id = session.isPending ? undefined : session.data?.user.id ?? null, name = session.data?.user.name ?? '', local = useStore(guest).best, save = useSave()
  useEffect(() => { if (id !== undefined && joined !== id) { joined = id; void connect(id === null ? null : { id, name }) } }, [id, name])
  return useMemo(() => [...(id ? learning?.games ?? [] : guestGames(local)), ...(save.owner === (id ?? null) ? missionGames(save) : [])], [id, learning, local, save])
}
