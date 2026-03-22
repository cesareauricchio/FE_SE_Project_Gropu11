import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'

export type FiredEvent = {
  ruleId: string
  ruleName: string
  firedAt: string   // ISO-8601
  message: string | null
}

/**
 * Connects to GET /api/events via Server-Sent Events and calls `onEvent` each time
 * a rule fires. Also automatically refreshes the rules list so lastFiredAt stays current.
 */
export function useRuleFiredEvents(onEvent: (e: FiredEvent) => void) {
  const queryClient = useQueryClient()
  const callbackRef = useRef(onEvent)
  callbackRef.current = onEvent

  useEffect(() => {
    const sse = new EventSource('/api/events')

    sse.addEventListener('rule-fired', (raw) => {
      const data = JSON.parse(raw.data) as FiredEvent
      callbackRef.current(data)
      queryClient.invalidateQueries({ queryKey: ['rules'] })
    })

    return () => sse.close()
  }, [queryClient])
}
