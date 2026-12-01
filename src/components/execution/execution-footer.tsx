import React from 'react'
import { makeLab } from '@/i18n'
import type { Locale } from '@/i18n'

export interface ExecutionFooterProps {
  locale: Locale
  rowsCount: number
  officesCount: number
  completion: number
  dirtyCount: number
}

export function ExecutionFooter({
  locale,
  rowsCount,
  officesCount,
  completion,
  dirtyCount,
}: ExecutionFooterProps) {
  const lab = makeLab(locale)

  return (
    <div className="hx-grid-foot">
      <span>
        {rowsCount} {lab('actions', 'ተግባራት')} · {officesCount} {lab('offices', 'ጽ/ቤቶች')} · {completion}%{' '}
        {lab('of the quarter plan', 'ከሩብ ዓመት ዕቅድ')}
      </span>
      <span className="hx-legend">
        <i className="hx-status-dot is-approved" /> {lab('Approved', 'ጸድቋል')}
        <i className="hx-status-dot is-submitted" /> {lab('In review', 'በግምገማ')}
        <i className="hx-status-dot is-draft" /> {lab('Draft', 'ረቂቅ')}
        <i className="hx-status-dot is-returned" /> {lab('Returned', 'ተመልሷል')}
      </span>
      <span className={dirtyCount ? 'is-dirty-text' : undefined}>
        {dirtyCount
          ? `${dirtyCount} ${lab('unsaved cells', 'ያልተቀመጡ ሕዋሳት')}`
          : lab('Everything saved', 'ሁሉም ተቀምጧል')}
      </span>
    </div>
  )
}
