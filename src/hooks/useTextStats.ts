import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { computeStats, type TextStats } from '@/utils/text/stats'
import { run } from '@/features/job'
export function useTextStats(content: string): TextStats {
  const deferred = useDeferredValue(content)
  const large = deferred.length > 100000 && typeof Worker !== 'undefined'
  const [stats, setStats] = useState(() => computeStats(''))
  useEffect(() => {
    if (!large) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      void run<TextStats>({ op: 'stats', text: deferred }, controller.signal)
        .then(setStats)
        .catch(() => {
          if (!controller.signal.aborted) setStats(computeStats(deferred))
        })
    }, 150)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [large, deferred])
  return useMemo(
    () => (large ? { ...stats, chars: deferred.length } : computeStats(deferred)),
    [deferred, large, stats],
  )
}
