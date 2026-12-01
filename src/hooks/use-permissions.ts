import { useCallback } from 'react'
import type { Bootstrap } from '@/lib/schemas'

export function usePermissions(bootstrap: Bootstrap | null | undefined) {
  const can = useCallback(
    (resource: string, ...actions: string[]) => {
      const granted = bootstrap?.capabilities?.[resource]
      if (!granted) return false
      return actions.some((action) => Boolean(granted[action]))
    },
    [bootstrap],
  )

  return { can }
}
