import type { ActionRow } from '@/lib/types'

export function fmt(value: number): string {
  if (!Number.isFinite(value)) return '—'
  const rounded = Math.round(value * 100) / 100
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}

export function pct(value: number, total: number): number {
  return total ? Math.min((value / total) * 100, 999) : 0
}

export const valuesOf = (row: ActionRow): number[] => row.weeks.map((cell) => cell.actual)

/** Change between a week and the one before it. */
export function wowAt(values: number[], sequence: number): number | null {
  if (sequence <= 1) return null
  const previous = values[sequence - 2] ?? 0
  const current = values[sequence - 1] ?? 0
  if (!previous) return current ? 100 : null
  return ((current - previous) / Math.abs(previous)) * 100
}

/** Straight-line projection of the running total over the whole quarter. */
export function paceOf(
  values: number[],
  week: number,
  totalWeeks: number,
  target: number,
): { projected: number; percent: number } {
  const soFar = values.slice(0, Math.max(week, 0)).reduce((sum, value) => sum + value, 0)
  const projected = week > 0 ? (soFar / week) * totalWeeks : 0
  return { projected, percent: target ? (projected / target) * 100 : 0 }
}

export function rowAttainment(row: ActionRow): number {
  const total = row.weeks.reduce((sum, cell) => sum + cell.actual, 0)
  return pct(total, row.target)
}
