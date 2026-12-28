import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { api, type PaperRequest } from '../lib/api'

/** Create a paper and open it. */
export const useStartPaper = () => {
  const client = useQueryClient(), navigate = useNavigate()
  return useMutation({ mutationFn: (body: PaperRequest) => api.createPaper(body), onSuccess: (p) => { client.setQueryData(['paper', p.id], p); navigate(`/paper/${p.id}`) }, onError: (e) => toast.error(e.message) })
}
