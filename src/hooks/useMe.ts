import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import type { Me, User } from '../../shared/types'
import { api } from '../lib/api'

const ME = ['me']

/** For the menu only: the server decides again with every request. */
export const isAdmin = (user: User) => user.role === 'admin' || user.role === 'super_admin'

/** The signed-in user, or null when signed out. */
export const useSession = () => useQuery({ queryKey: ME, queryFn: api.session })

/** For pages behind RequireUser, where a user is certain. */
export const useMe = (): Me => {
  const { data } = useSession()
  if (!data) throw new Error('useMe was used outside a signed-in page.')
  return data
}

/** Replace the session and drop everything loaded for the previous one. */
const switchSession = (client: QueryClient, me: Me | null) => {
  client.setQueryData(ME, me)
  client.removeQueries({ predicate: (query) => query.queryKey[0] !== ME[0] })
}

/** Wraps login and register: the response is the new session. */
export const useSignIn = <T>(action: (values: T) => Promise<Me>) => {
  const client = useQueryClient()
  return useMutation({
    mutationFn: action,
    onSuccess: (me) => switchSession(client, me),
  })
}

export const useSignOut = () => {
  const client = useQueryClient()
  return useMutation({
    mutationFn: api.logout,
    onSuccess: () => switchSession(client, null),
  })
}

/** After the account is gone: forget everything that was loaded for it. */
export const useSignedOut = () => { const client = useQueryClient(); return () => switchSession(client, null) }
