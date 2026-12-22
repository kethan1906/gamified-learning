import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { GameId } from '../../shared/types'
import { api } from '../lib/api'

export const useSaveGame = (game: GameId) => {
  const client = useQueryClient()
  const { mutate } = useMutation({
    mutationFn: (value: number) => api.saveGame(game, value),
    onSuccess: () => client.invalidateQueries({ queryKey: ['games'] }),
    onError: () => toast.error('Your result could not be saved.'),
  })
  return mutate
}
