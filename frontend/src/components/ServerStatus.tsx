import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { api } from '../api'

const NOTICE_DELAY_MS = 3000
const RETRY_DELAY_MS = 3000

export function ServerStatus() {
  const queryClient = useQueryClient()
  const { fetchStatus, dataUpdatedAt } = useQuery({
    queryKey: ['health'],
    queryFn: () => api.health().then(() => true),
    retry: true,
    retryDelay: RETRY_DELAY_MS,
  })

  useEffect(() => {
    if (dataUpdatedAt) void queryClient.refetchQueries({ predicate: (query) => query.state.status === 'error' })
  }, [dataUpdatedAt, queryClient])

  return fetchStatus !== 'idle' ? <WakingNotice /> : null
}

function WakingNotice() {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), NOTICE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [])
  return (
    <p className="server-status" role="status" hidden={!visible}>
      {visible && 'Waking up the server. This can take a minute or two.'}
    </p>
  )
}
