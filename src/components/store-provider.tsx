'use client'

/**
 * Creates one Redux store per browser session and hands it to the tree.
 *
 * The token is read from `localStorage` in an effect, never during the store's
 * first render: the server rendered the "restoring your session" screen, and
 * reading storage inline made the client's first paint the sign-in screen
 * instead — a hydration mismatch. The first client render now matches the
 * server exactly, then the session slot fills in.
 */

import { useEffect } from 'react'
import { Provider } from 'react-redux'

import { getToken } from '@/api/client'
import { hydrate } from '@/api/slices/session-slice'
import { store } from '@/api/store'

export function StoreProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    store.dispatch(hydrate(getToken()))
  }, [])

  return <Provider store={store}>{children}</Provider>
}
