/**
 * What survives a reload: the page the user was reading and the language.
 *
 * Deliberately outside the Redux store. The store's first render has to match
 * the server HTML (see `store-provider`), so persisted values are applied from
 * an effect after hydration instead of during the initial render.
 */

import { normalizeLocale, type Locale } from '@/i18n'

export const SECTIONS = ['overview', 'plan', 'execution', 'calendar', 'quarters', 'woredas', 'historical', 'approvals', 'reports', 'access', 'audit'] as const

export type Section = (typeof SECTIONS)[number]

/** The language is any active code, so a new language needs no type change. */
export type { Locale }

export interface UiPreferences {
  section: Section
  locale: Locale
}

const KEY = 'planpulse:ui'
const LEGACY_KEY = 'hadaf:ui'

export const DEFAULT_PREFERENCES: UiPreferences = { section: 'overview', locale: 'am' }

export function readPreferences(): UiPreferences {
  try {
    const raw = window.localStorage.getItem(KEY) ?? window.localStorage.getItem(LEGACY_KEY)
    if (!raw) return DEFAULT_PREFERENCES
    const parsed = JSON.parse(raw) as Partial<UiPreferences>
    return {
      section: SECTIONS.includes(parsed.section as Section) ? (parsed.section as Section) : DEFAULT_PREFERENCES.section,
      locale: normalizeLocale(parsed.locale),
    }
  } catch {
    return DEFAULT_PREFERENCES
  }
}

export function writePreferences(preferences: UiPreferences): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(preferences))
  } catch {
    // Private mode or a full quota: the next visit simply starts on Overview.
  }
}
