'use client'

/**
 * One pagination control for every list in the workspace.
 *
 * It is deliberately "dumb": the server decides how many rows a page holds and
 * how many rows exist in total, and this component only turns that into
 * `offset` values. Pages are therefore real `?offset=` requests, never client
 * side slicing.
 *
 * The control itself is a toggle: a rounded pill with the previous arrow, the
 * page counter and the next arrow, so moving pages reads like flipping a
 * switch rather than picking a number out of a row of buttons.
 */

import { makeLab } from '@/i18n'
import type { Locale } from '@/i18n'
import { ChevronLeft, ChevronRight } from 'lucide-react'


export interface PaginationProps {
  /** Total rows the server reports for the current filters. */
  count: number
  /** Rows per page, as returned by the server. */
  limit: number
  /** Rows already skipped, as returned by the server. */
  offset: number
  onOffsetChange: (offset: number) => void
  /** What the rows are, for the "1–20 of 84 events" caption. */
  itemLabel?: string
  busy?: boolean
  locale?: Locale
  className?: string
}

export function pageCount(count: number, limit: number): number {
  return Math.max(1, Math.ceil(count / Math.max(1, limit)))
}

export function Pagination({
  count,
  limit,
  offset,
  onOffsetChange,
  itemLabel = 'items',
  busy = false,
  locale = 'en',
  className = '',
}: PaginationProps) {
  const lab = makeLab(locale)
  const size = Math.max(1, limit)
  const pages = pageCount(count, size)
  const current = Math.min(pages, Math.floor(offset / size) + 1)
  const from = count === 0 ? 0 : offset + 1
  const to = Math.min(count, offset + size)

  if (count === 0) return null

  const go = (page: number) => {
    const next = Math.max(1, Math.min(pages, page))
    if (next === current || busy) return
    onOffsetChange((next - 1) * size)
  }

  return (
    <div
      className={`hx-pagination ${className}`.trim()}
      role="navigation"
      aria-label={lab('Pagination', 'የገጽ መቆጣጠሪያ')}
    >
      <span className="hx-pagination-info">
        {lab(
          `Showing ${from}–${to} of ${count} ${itemLabel}`,
          `${from}–${to} ከ ${count} ${itemLabel}`,
        )}
      </span>
      {pages > 1 && (
        <div className="hx-pager">
          <button
            type="button"
            className="hx-pager-arrow"
            onClick={() => go(current - 1)}
            disabled={current <= 1 || busy}
            aria-label={lab('Previous page', 'ያለፈው ገጽ')}
          >
            <ChevronLeft size={15} />
          </button>
          <span className="hx-pager-label" aria-live="polite">
            {lab('Page', 'ገጽ')} <b>{current}</b> <i>/</i> {pages}
          </span>
          <button
            type="button"
            className="hx-pager-arrow"
            onClick={() => go(current + 1)}
            disabled={current >= pages || busy}
            aria-label={lab('Next page', 'ቀጣይ ገጽ')}
          >
            <ChevronRight size={15} />
          </button>
        </div>
      )}
    </div>
  )
}
