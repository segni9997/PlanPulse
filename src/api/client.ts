/**
 * Transport primitives shared by the RTK Query client.
 *
 * Endpoint definitions live in `lib/api/hadaf-api.ts`; this module only carries
 * the base URL, the token store and the error shapes both sides agree on.
 */

import type { ZodError } from 'zod'

export const API_URL = (
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_URL) ||
  (typeof process !== 'undefined' && process.env && process.env.NEXT_PUBLIC_API_URL) ||
  // The sub-city (SaaS) backend is the live API; ../backend on 8000 is the
  // legacy single-container server and knows nothing about sub-cities.
  'http://localhost:8001'
).replace(/\/$/, '')
const TOKEN_KEY = 'planpulse.token'
const LEGACY_TOKEN_KEY = 'hadaf.token'
const SESSION_META_KEY = 'planpulse.session_meta'
const SAVED_DRAFTS_KEY = 'planpulse.saved_drafts'
const SESSION_NOTICE_KEY = 'planpulse.session_notice'

export interface SessionMeta {
  idleTimeoutMinutes: number
  sessionExpiresAt: string | null
  issuedAt?: string
}

export function getSessionMeta(): SessionMeta | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(SESSION_META_KEY)
    return raw ? (JSON.parse(raw) as SessionMeta) : null
  } catch {
    return null
  }
}

export function setSessionMeta(meta: SessionMeta | null): void {
  if (typeof window === 'undefined') return
  if (meta) {
    window.localStorage.setItem(SESSION_META_KEY, JSON.stringify(meta))
  } else {
    window.localStorage.removeItem(SESSION_META_KEY)
  }
}

/** Backup unsaved execution grid cells into sessionStorage for data loss protection. */
export function saveDraftsToStorage(
  username: string | undefined,
  cells: Record<string, { value?: number; remark?: string; planned?: number }>,
): boolean {
  if (typeof window === 'undefined') return false
  if (!cells || Object.keys(cells).length === 0) return true
  try {
    const payload = {
      username: username ?? 'anonymous',
      cells,
      savedAt: new Date().toISOString(),
    }
    window.sessionStorage.setItem(SAVED_DRAFTS_KEY, JSON.stringify(payload))
    return true
  } catch {
    return false
  }
}

export function loadDraftsFromStorage(
  username?: string,
): Record<string, { value?: number; remark?: string; planned?: number }> | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(SAVED_DRAFTS_KEY)
    if (!raw) return null
    const payload = JSON.parse(raw) as {
      username?: string
      cells?: Record<string, { value?: number; remark?: string; planned?: number }>
    }
    if (!payload.cells || Object.keys(payload.cells).length === 0) return null
    if (username && payload.username !== username) {
      clearDraftsFromStorage()
      return null
    }
    return payload.cells
  } catch {
    return null
  }
}

export function clearDraftsFromStorage(): void {
  if (typeof window === 'undefined') return
  window.sessionStorage.removeItem(SAVED_DRAFTS_KEY)
}

export type SessionNoticeType = 'inactivity' | 'workday' | 'revoked' | 'general'

export interface SessionNotice {
  type: SessionNoticeType
  message: string
  messageAm: string
  hasDrafts?: boolean
  timestamp: string
}

export function setSessionNotice(notice: SessionNotice | null): void {
  if (typeof window === 'undefined') return
  if (notice) {
    window.sessionStorage.setItem(SESSION_NOTICE_KEY, JSON.stringify(notice))
  } else {
    window.sessionStorage.removeItem(SESSION_NOTICE_KEY)
  }
}

export function getSessionNotice(): SessionNotice | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(SESSION_NOTICE_KEY)
    return raw ? (JSON.parse(raw) as SessionNotice) : null
  } catch {
    return null
  }
}

export function clearSessionNotice(): void {
  if (typeof window === 'undefined') return
  window.sessionStorage.removeItem(SESSION_NOTICE_KEY)
}

/** The one error shape the store, the toasts and the forms all understand. */
export interface RequestError {
  status: number | string
  message: string
  field?: string
  /** The JSON body Django sent, when it sent one: extra flags such as `locked`. */
  body?: Record<string, unknown>
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null
  return window.localStorage.getItem(TOKEN_KEY) ?? window.localStorage.getItem(LEGACY_TOKEN_KEY)
}

export function setToken(token: string | null): void {
  if (typeof window === 'undefined') return
  if (token) {
    window.localStorage.setItem(TOKEN_KEY, token)
  } else {
    window.localStorage.removeItem(TOKEN_KEY)
    window.localStorage.removeItem(LEGACY_TOKEN_KEY)
  }
}

/** Django answers with `detail`, `errors[]` or a field map — read all three. */
export function failure(payload: unknown, status: number | string): RequestError {
  if (typeof payload === 'string' && payload.trim()) {
    return { status, message: payload.slice(0, 300) }
  }
  if (payload && typeof payload === 'object') {
    const body = payload as Record<string, unknown>
    if (typeof body.detail === 'string') {
      return {
        status,
        message: body.detail,
        field: typeof body.field === 'string' ? body.field : undefined,
        body,
      }
    }
    if (Array.isArray(body.errors) && body.errors.length) {
      return { status, message: String(body.errors[0]), body }
    }
    if (typeof body.error === 'string') {
      return { status, message: body.error, body }
    }
    for (const [field, value] of Object.entries(body)) {
      if (Array.isArray(value) && value.length) {
        return { status, message: `${field}: ${String(value[0])}`, field, body }
      }
      if (typeof value === 'string' && value) {
        return { status, message: `${field}: ${value}`, field, body }
      }
    }
    return { status, message: `Request failed with ${status}`, body }
  }
  if (status === 0) {
    return { status, message: 'The API did not answer. Is the Django server running?' }
  }
  return { status, message: `Request failed with ${status}` }
}

/** Send the first Zod issue through the same channel as an API error. */
export function zodFailure(error: ZodError): RequestError {
  const issue = error.issues[0]
  const path = issue?.path?.filter((part) => part !== '').join('.')
  return { status: 422, message: path ? `${path}: ${issue.message}` : (issue?.message ?? 'Invalid input.'), field: path }
}

/** Anything a `catch` can hand us, turned into a sentence for the toast. */
export function errorMessage(cause: unknown): string {
  if (!cause) return 'Something went wrong.'
  if (typeof cause === 'string') return cause
  if (typeof cause === 'object' && 'message' in cause && typeof (cause as { message: unknown }).message === 'string') {
    return (cause as { message: string }).message
  }
  if (cause instanceof Error) return cause.message
  return 'Something went wrong.'
}
