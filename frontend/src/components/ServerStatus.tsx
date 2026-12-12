import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { api } from '../api'
import { useConnection } from '../connection'
import { getOffline } from '../offline/store'

const NOTICE_DELAY_MS = 3000
const RETRY_DELAY_MS = 3000

export function ServerStatus() {
  const queryClient = useQueryClient()
  const connection = useConnection()

  useEffect(() => {
    if (connection !== 'connecting') return
    let timer: ReturnType<typeof setTimeout>
    let stopped = false
    async function check() {
      await api.health().catch(() => {
        if (!stopped) timer = setTimeout(check, RETRY_DELAY_MS)
      })
    }
    void check()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [connection])

  useEffect(() => {
    if (connection !== 'online') return
    const savedCopies = getOffline().enabled
    void queryClient.invalidateQueries({
      predicate: ({ queryKey, state }) =>
        state.status === 'error' || (savedCopies && queryKey[0] !== 'review-queue'),
    })
  }, [connection, queryClient])

  return connection === 'connecting' ? <WakingNotice /> : null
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
