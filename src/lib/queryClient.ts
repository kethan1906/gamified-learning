import { QueryClient } from '@tanstack/react-query'
import { ApiError } from './api'

export const queryClient = new QueryClient({
  defaultOptions: {
    // Without a connection a request fails at once and says so. By default it would wait silently.
    mutations: { networkMode: 'always' },
    queries: { networkMode: 'always', staleTime: 30_000, retry: (failures, error) => failures < 1 && !(error instanceof ApiError && error.status > 0 && error.status < 500) },
  },
})
