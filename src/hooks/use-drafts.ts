import { useCallback } from 'react'
import { useAppDispatch, useAppSelector } from '@/api/store'
import {
  discardDrafts,
  restoreDrafts,
  setCell as setCellAction,
  type PendingCell,
} from '@/api/slices/draft-slice'
import {
  clearDraftsFromStorage,
  loadDraftsFromStorage,
  saveDraftsToStorage,
} from '@/api/client'

export function useDrafts(username?: string) {
  const dispatch = useAppDispatch()
  const pending = useAppSelector((state) => state.draft.cells)
  const dirtyCount = Object.keys(pending).length

  const setCell = useCallback(
    (actionId: number, sequence: number, patch: Partial<PendingCell>) => {
      dispatch(setCellAction({ actionId, sequence, patch }))
    },
    [dispatch],
  )

  const discard = useCallback(() => {
    dispatch(discardDrafts())
    clearDraftsFromStorage()
  }, [dispatch])

  const backupDrafts = useCallback(() => {
    if (dirtyCount > 0 && username) {
      saveDraftsToStorage(username, pending)
    }
  }, [dirtyCount, username, pending])

  const restorePendingDrafts = useCallback(() => {
    if (!username) return 0
    const restored = loadDraftsFromStorage(username)
    if (restored && Object.keys(restored).length > 0) {
      dispatch(restoreDrafts(restored))
      clearDraftsFromStorage()
      return Object.keys(restored).length
    }
    return 0
  }, [username, dispatch])

  return {
    pending,
    dirtyCount,
    setCell,
    discard,
    backupDrafts,
    restorePendingDrafts,
  }
}
