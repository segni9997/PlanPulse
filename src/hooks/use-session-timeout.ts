import { useCallback, useEffect, useRef, useState } from 'react'
import { useAppDispatch, useAppSelector } from '@/api/store'
import {
  clearSession,
  setSessionMeta as setSessionMetaAction,
  setToken as setSessionToken,
  setWarningModal,
  touchActivity,
} from '@/api/slices/session-slice'
import { discardDrafts } from '@/api/slices/draft-slice'
import { resetFilters } from '@/api/slices/ui-slice'
import {
  getSessionMeta,
  setSessionMeta,
  setSessionNotice,
  setToken as persistToken,
} from '@/api/client'
import { hadafApi, requestTokenRefresh } from '@/api/hadaf-api'

export interface UseSessionTimeoutOptions {
  token: string | null
  isAdminOrAccess: boolean
  username?: string
  dirtyCount: number
  pendingCells: Record<string, { value?: number; remark?: string; planned?: number }>
  onNotify?: (message: string) => void
  lab: (en: string, am?: string) => string
}

export function useSessionTimeout({
  token,
  isAdminOrAccess,
  username,
  dirtyCount,
  pendingCells,
  onNotify,
  lab,
}: UseSessionTimeoutOptions) {
  const dispatch = useAppDispatch()
  const warningOpen = useAppSelector((state) => state.session.warningModalOpen)
  const warningRemainingSeconds = useAppSelector((state) => state.session.warningRemainingSeconds)
  const sessionExpiresAt = useAppSelector((state) => state.session.sessionExpiresAt)
  const idleTimeoutMinutes = useAppSelector((state) => state.session.idleTimeoutMinutes)

  const [isWorkdayExpiring, setIsWorkdayExpiring] = useState(false)
  const lastActiveRef = useRef(Date.now())

  const effectiveIdleMinutes = isAdminOrAccess ? 15 : (idleTimeoutMinutes || 30)

  // Hydrate session metadata from localStorage on boot
  useEffect(() => {
    const meta = getSessionMeta()
    if (meta) {
      dispatch(
        setSessionMetaAction({
          idleTimeoutMinutes: meta.idleTimeoutMinutes,
          sessionExpiresAt: meta.sessionExpiresAt,
        }),
      )
    }
  }, [dispatch])

  // Track real user interaction events (clicks, keys, touch, scroll, form inputs)
  useEffect(() => {
    if (!token) return

    let lastThrottled = 0
    const onUserActivity = () => {
      const now = Date.now()
      if (now - lastThrottled < 1000) return
      lastThrottled = now
      lastActiveRef.current = now
      dispatch(touchActivity())
    }

    const events = ['mousedown', 'keydown', 'touchstart', 'scroll', 'input', 'change']
    for (const ev of events) {
      window.addEventListener(ev, onUserActivity, { passive: true })
    }
    return () => {
      for (const ev of events) {
        window.removeEventListener(ev, onUserActivity)
      }
    }
  }, [token, dispatch])

  // Handle clean session termination on timeout or workday limit
  const handleSessionExpired = useCallback(
    async (reason: 'inactivity' | 'workday' | 'general' = 'inactivity') => {
      // 1. Back up unsaved drafts to storage
      if (dirtyCount > 0 && username) {
        import('@/api/client').then(({ saveDraftsToStorage }) => {
          saveDraftsToStorage(username, pendingCells)
        })
      }

      // 2. Set notice for the login page
      const message =
        reason === 'workday'
          ? 'Your absolute workday session limit was reached. Please sign in again.'
          : 'Your session expired due to inactivity. Sign in to resume where you left off.'
      const messageAm =
        reason === 'workday'
          ? 'የተፈቀደው የስራ ቀን ክፍለ ጊዜ አልቋል። እባክዎ እንደገና ይግቡ።'
          : 'በእንቅስቃሴ ማነስ ምክንያት ክፍለ ጊዜዎ አልቋል። ካቆሙበት ለመቀጠል እንደገና ይግቡ።'

      setSessionNotice({
        type: reason,
        message,
        messageAm,
        hasDrafts: dirtyCount > 0,
        timestamp: new Date().toISOString(),
      })

      // 3. Revoke server session
      try {
        await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:8001'}/api/auth/logout/`, {
          method: 'POST',
          credentials: 'include',
        })
      } catch {
        /* ignore */
      }

      // 4. Clear client state
      persistToken(null)
      setSessionMeta(null)
      dispatch(clearSession())
      dispatch(discardDrafts())
      dispatch(resetFilters())
      dispatch(hadafApi.util.resetApiState())
    },
    [dirtyCount, username, pendingCells, dispatch],
  )

  // Countdown timer & expiry checker (every 1 second)
  useEffect(() => {
    if (!token) return

    const interval = setInterval(() => {
      const now = Date.now()
      const idleTimeoutMs = effectiveIdleMinutes * 60 * 1000
      const idleRemainingSec = Math.floor((idleTimeoutMs - (now - lastActiveRef.current)) / 1000)

      let workdayRemainingSec = Infinity
      if (sessionExpiresAt) {
        workdayRemainingSec = Math.floor((new Date(sessionExpiresAt).getTime() - now) / 1000)
      }

      const minRemaining = Math.min(idleRemainingSec, workdayRemainingSec)
      const workdayExpiring = workdayRemainingSec <= idleRemainingSec

      if (minRemaining <= 0) {
        dispatch(setWarningModal({ open: false, remainingSeconds: 0 }))
        handleSessionExpired(workdayExpiring ? 'workday' : 'inactivity')
        return
      }

      if (minRemaining <= 120) {
        setIsWorkdayExpiring(workdayExpiring)
        dispatch(setWarningModal({ open: true, remainingSeconds: minRemaining }))
        if (dirtyCount > 0 && username) {
          import('@/api/client').then(({ saveDraftsToStorage }) => {
            saveDraftsToStorage(username, pendingCells)
          })
        }
      } else if (warningOpen) {
        dispatch(setWarningModal({ open: false, remainingSeconds: 120 }))
      }
    }, 1000)

    return () => clearInterval(interval)
  }, [
    token,
    effectiveIdleMinutes,
    sessionExpiresAt,
    warningOpen,
    dirtyCount,
    username,
    pendingCells,
    dispatch,
    handleSessionExpired,
  ])

  // Proactive token refresh (every 13 minutes while user is active)
  useEffect(() => {
    if (!token) return
    const timer = setInterval(async () => {
      const now = Date.now()
      const inactiveDuration = now - lastActiveRef.current
      if (inactiveDuration < effectiveIdleMinutes * 60 * 1000) {
        await requestTokenRefresh()
      }
    }, 13 * 60 * 1000)
    return () => clearInterval(timer)
  }, [token, effectiveIdleMinutes])

  // Stay signed in action called from the warning modal
  const staySignedIn = useCallback(async () => {
    const newToken = await requestTokenRefresh()
    lastActiveRef.current = Date.now()
    dispatch(touchActivity())
    dispatch(setWarningModal({ open: false, remainingSeconds: 120 }))
    if (newToken) {
      dispatch(setSessionToken(newToken))
      onNotify?.(lab('Session renewed. You stay signed in.', 'ክፍለ ጊዜዎ ታድሷል። እንደገቡ ይቆያሉ።'))
    }
  }, [dispatch, onNotify, lab])

  return {
    warningOpen,
    warningRemainingSeconds,
    isWorkdayExpiring,
    staySignedIn,
    handleSessionExpired,
  }
}
