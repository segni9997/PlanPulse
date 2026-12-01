/** Number shaping shared by the overview and report pages. */

import type { ActionRow } from '@/lib/types'

export function fmt(value: number): string {
  const rounded = Math.round(value * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}

export function pct(value: number, total: number): number {
  return total ? Math.min((value / total) * 100, 999) : 0
}

export function rowAttainment(row: ActionRow): number {
  const total = row.weeks.reduce((sum, cell) => sum + cell.actual, 0)
  return pct(total, row.target)
}

function hexToRgb(color: string): [number, number, number] {
  const raw = (color || '').replace('#', '').trim()
  const full = raw.length === 3 ? raw.split('').map((part) => part + part).join('') : raw
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return [20, 149, 138]
  const value = Number.parseInt(full, 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

/** `#14958a` at 0.13 -> the soft tint behind a status pill. */
export function withAlpha(color: string, alpha: number): string {
  const [red, green, blue] = hexToRgb(color)
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`
}

/** Push a colour towards black, for the foot of a bar gradient. */
export function shade(color: string, amount = 0.16): string {
  const mix = (channel: number) => Math.max(0, Math.round(channel * (1 - amount)))
  return `#${hexToRgb(color)
    .map((channel) => mix(channel).toString(16).padStart(2, '0'))
    .join('')}`
}
