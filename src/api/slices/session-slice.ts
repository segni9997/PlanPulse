/**
 * Who is signed in: the token plus the hydration flag.
 *
 * The token is mirrored into `localStorage` so a reload keeps the session; the
 * API client reads it through `getToken()` rather than through the store, which
 * keeps the transport layer free of React context.
 */

import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

export interface SessionState {
  token: string | null
  /** False until the first client render has read the token from storage. */
  hydrated: boolean
  idleTimeoutMinutes: number
  sessionExpiresAt: string | null
  lastActiveAt: number
  warningModalOpen: boolean
  warningRemainingSeconds: number
}

const initialState: SessionState = {
  token: null,
  hydrated: false,
  idleTimeoutMinutes: 30,
  sessionExpiresAt: null,
  lastActiveAt: Date.now(),
  warningModalOpen: false,
  warningRemainingSeconds: 120,
}

const sessionSlice = createSlice({
  name: 'session',
  initialState,
  reducers: {
    hydrate(state, action: PayloadAction<string | null>) {
      state.token = action.payload
      state.hydrated = true
      state.lastActiveAt = Date.now()
    },
    setToken(state, action: PayloadAction<string | null>) {
      state.token = action.payload
      state.hydrated = true
      state.lastActiveAt = Date.now()
    },
    setSessionMeta(
      state,
      action: PayloadAction<{ idleTimeoutMinutes?: number; sessionExpiresAt?: string | null }>,
    ) {
      if (action.payload.idleTimeoutMinutes !== undefined) {
        state.idleTimeoutMinutes = action.payload.idleTimeoutMinutes
      }
      if (action.payload.sessionExpiresAt !== undefined) {
        state.sessionExpiresAt = action.payload.sessionExpiresAt
      }
    },
    touchActivity(state) {
      state.lastActiveAt = Date.now()
      if (state.warningModalOpen) {
        state.warningModalOpen = false
      }
    },
    setWarningModal(state, action: PayloadAction<{ open: boolean; remainingSeconds?: number }>) {
      state.warningModalOpen = action.payload.open
      if (action.payload.remainingSeconds !== undefined) {
        state.warningRemainingSeconds = action.payload.remainingSeconds
      }
    },
    tickWarning(state) {
      if (state.warningRemainingSeconds > 0) {
        state.warningRemainingSeconds -= 1
      }
    },
    clearSession(state) {
      state.token = null
      state.hydrated = true
      state.sessionExpiresAt = null
      state.warningModalOpen = false
      state.warningRemainingSeconds = 120
    },
  },
})

export const {
  hydrate,
  setToken,
  setSessionMeta,
  touchActivity,
  setWarningModal,
  tickWarning,
  clearSession,
} = sessionSlice.actions
export default sessionSlice.reducer
