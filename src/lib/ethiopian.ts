/**
 * Ethiopian calendar support.
 *
 * The API stores and compares every date as a Gregorian ISO string, so this
 * module is presentation only: it converts for display and for typed entry.
 * A reader of Amharic sees the Ethiopian calendar (ዓ.ም); every other language
 * keeps the Gregorian one, exactly as the browser renders it.
 *
 * Conversion follows the standard Amete Mihret arithmetic: the year starts on
 * 1 Meskerem, twelve months of thirty days plus Pagume, and the epoch sits at
 * Julian day 1723856.
 */

import type { Locale } from '@/i18n'
import { localeTag, translate } from '@/i18n'

export interface EthiopianDate {
  year: number
  month: number
  day: number
}

export const ETHIOPIAN_MONTHS_AM = [
  'መስከረም',
  'ጥቅምት',
  'ህዳር',
  'ታህሳስ',
  'ጥር',
  'የካቲት',
  'መጋቢት',
  'ሚያዝያ',
  'ግንቦት',
  'ሰኔ',
  'ሃምሌ',
  'ነሃሴ',
  'ጳጉሜ',
] as const

/** Indexed like `Date.getDay()`: Sunday first. */
const WEEKDAYS_AM = ['እሑድ', 'ሰኞ', 'ማክሰኞ', 'ረቡዕ', 'ሐሙስ', 'ዓርብ', 'ቅዳሜ'] as const

const EPOCH = 1723856

/** Amharic is the only language that reads dates in the Ethiopian calendar. */
export function usesEthiopianCalendar(locale: Locale): boolean {
  return locale === 'am'
}

function gregorianToJdn(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12)
  const y = year + 4800 - a
  const m = month + 12 * a - 3
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  )
}

function jdnToGregorian(jdn: number): { year: number; month: number; day: number } {
  const a = jdn + 32044
  const b = Math.floor((4 * a + 3) / 146097)
  const c = a - Math.floor((146097 * b) / 4)
  const d = Math.floor((4 * c + 3) / 1461)
  const e = c - Math.floor((1461 * d) / 4)
  const m = Math.floor((5 * e + 2) / 153)
  return {
    day: e - Math.floor((153 * m + 2) / 5) + 1,
    month: m + 3 - 12 * Math.floor(m / 10),
    year: 100 * b + d - 4800 + Math.floor(m / 10),
  }
}

/** Split an ISO date without letting the browser shift it across a timezone. */
function isoParts(value: string): { year: number; month: number; day: number } | null {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number)
  if (!year || !month || !day) return null
  return { year, month, day }
}

function jdnOf(value: string | Date | null | undefined): number | null {
  if (!value) return null
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null
    return gregorianToJdn(value.getFullYear(), value.getMonth() + 1, value.getDate())
  }
  const parts = isoParts(value)
  return parts ? gregorianToJdn(parts.year, parts.month, parts.day) : null
}

export function toEthiopian(value: string | Date | null | undefined): EthiopianDate | null {
  const jdn = jdnOf(value)
  if (jdn === null) return null
  const r = (jdn - EPOCH) % 1461
  const n = (r % 365) + 365 * Math.floor(r / 1460)
  return {
    year: 4 * Math.floor((jdn - EPOCH) / 1461) + Math.floor(r / 365) - Math.floor(r / 1460),
    month: Math.floor(n / 30) + 1,
    day: (n % 30) + 1,
  }
}

function ethiopianToJdn({ year, month, day }: EthiopianDate): number {
  return EPOCH + 365 + 365 * (year - 1) + Math.floor(year / 4) + 30 * month + day - 31
}

/** `YYYY-MM-DD` in the Gregorian calendar, or null when the date is not real. */
export function ethiopianToIso({ year, month, day }: EthiopianDate): string | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null
  if (year < 1900 || year > 2200) return null
  if (month < 1 || month > 13) return null
  // Pagume has six days in the year before a leap year.
  const lastDay = month === 13 ? (year % 4 === 3 ? 6 : 5) : 30
  if (day < 1 || day > lastDay) return null
  const gregorian = jdnToGregorian(ethiopianToJdn({ year, month, day }))
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${gregorian.year}-${pad(gregorian.month)}-${pad(gregorian.day)}`
}

/** `2019-08-10` for an Ethiopian date, the shape the typed field expects. */
export function ethiopianInputValue(value: string | null | undefined): string {
  const date = toEthiopian(value)
  if (!date) return ''
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${date.year}-${pad(date.month)}-${pad(date.day)}`
}

/** Accept `2019-08-10`, `2019/8/10` or `10-08-2019` (day first is not guessed). */
export function parseEthiopianInput(text: string): string | null {
  const parts = text.match(/\d+/g)
  if (!parts || parts.length < 3) return null
  const [year, month, day] = parts.slice(0, 3).map(Number)
  return ethiopianToIso({ year, month, day })
}

function ethiopianLabel(date: EthiopianDate): string {
  return `${date.day} ${ETHIOPIAN_MONTHS_AM[date.month - 1]} ${date.year} ዓ.ም`
}

/** A date the way the active language writes it; `—` for nothing. */
export function formatCalendarDate(
  value: string | Date | null | undefined,
  locale: Locale,
  options: { weekday?: boolean } = {},
): string {
  if (!value) return '—'
  if (usesEthiopianCalendar(locale)) {
    const date = toEthiopian(value)
    if (!date) return '—'
    const day = options.weekday ? `${weekdayName(value, locale)}፣ ` : ''
    return `${day}${ethiopianLabel(date)}`
  }
  const date = value instanceof Date ? value : new Date(`${value.slice(0, 10)}T00:00:00`)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString(localeTag(locale), {
    ...(options.weekday ? { weekday: 'short' as const } : {}),
    day: 'numeric',
    month: 'short',
  })
}

/** Same idea for a deadline: the date plus the clock time. */
export function formatCalendarDateTime(value: string | null | undefined, locale: Locale): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  const time = date.toLocaleTimeString(localeTag(locale), { hour: '2-digit', minute: '2-digit' })
  return `${formatCalendarDate(value, locale)} · ${time}`
}

export function weekdayName(value: string | Date | null | undefined, locale: Locale): string {
  const jdn = jdnOf(value)
  if (jdn === null) return ''
  if (usesEthiopianCalendar(locale)) return WEEKDAYS_AM[(jdn + 1) % 7]
  const date = value instanceof Date ? value : new Date(`${String(value).slice(0, 10)}T00:00:00`)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString(localeTag(locale), { weekday: 'long' })
}

/** Gregorian echo shown under an Ethiopian entry so nothing is typed blind. */
export function formatGregorianShort(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(`${value.slice(0, 10)}T00:00:00`)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

/** `1 Meskerem 2019 ዓ.ም` → the label for today in the active language. */
export function todayLabel(locale: Locale): string {
  return formatCalendarDate(new Date(), locale, { weekday: true })
}

export function calendarNote(locale: Locale): string {
  return translate(
    locale,
    'Dates follow the Ethiopian calendar (ዓ.ም).',
    'ቀኖች በኢትዮጵያ ዘመን አቆጣጠር (ዓ.ም) ይታያሉ።',
  )
}
