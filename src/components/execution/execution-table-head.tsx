import React, { useMemo } from 'react'
import { LockKeyhole } from 'lucide-react'
import { localizedText, makeLab, weekMark } from '@/i18n'
import type { Locale } from '@/i18n'
import { formatCalendarDate } from '@/lib/ethiopian'

export interface ExecutionTableHeadProps {
  locale: Locale
  showClusterColumn: boolean
  showForecast?: boolean
  visibleWeeks: Array<{
    id: number
    sequence: number
    state: string
    starts_on: string
    ends_on: string
    month?: string
    month_am?: string
    month_translations?: any
  }>
  focusWeek: number
  onSelectFocusWeek: (seq: number) => void
  isPlanMode?: boolean
  manage?: boolean
}

export function ExecutionTableHead({
  locale,
  showClusterColumn,
  showForecast = false,
  visibleWeeks,
  focusWeek,
  onSelectFocusWeek,
  isPlanMode = false,
  manage = false,
}: ExecutionTableHeadProps) {
  const lab = makeLab(locale)
  const shortDate = (value?: string | null) => formatCalendarDate(value, locale)

  const stateLabel = (state: string) =>
    state === 'open'
      ? lab('Open now', 'አሁን ክፍት')
      : state === 'upcoming'
        ? lab('Upcoming', 'ይቀርባል')
        : lab('Closed', 'ተዘግቷል')

  const monthGroups = useMemo(() => {
    const groups: Array<{
      key: number
      label: string
      weeks: typeof visibleWeeks
    }> = []

    visibleWeeks.forEach((week) => {
      const monthIdx = Math.ceil(week.sequence / 4) || 1
      let group = groups.find((g) => g.key === monthIdx)
      if (!group) {
        const rawName = week.month_translations
          ? localizedText(week.month_translations, 'name', locale, week.month, week.month_am)
          : (locale === 'am' ? week.month_am : week.month) || ''
        const label = rawName
          ? `${lab('Month', 'ወር')} ${monthIdx} (${rawName})`
          : `${lab('Month', 'ወር')} ${monthIdx}`
        group = { key: monthIdx, label, weeks: [] }
        groups.push(group)
      }
      group.weeks.push(week)
    })
    return groups
  }, [visibleWeeks, locale])

  return (
    <thead>
      <tr>
        {showClusterColumn && (
          <th rowSpan={2} className="hx-plan-cluster is-sticky-cluster">
            {lab('Cluster', 'ክላስተር')}
          </th>
        )}
        <th rowSpan={2} className="hx-plan-office is-sticky-office">
          {lab('Office', 'ተቋም / ጽ/ቤት')}
        </th>
        <th rowSpan={2} className="hx-plan-goal">
          {lab('Goal', 'ግብ')}
        </th>
        <th rowSpan={2} className="hx-plan-vision">
          {lab('Objective', 'ዓላማ')}
        </th>
        <th rowSpan={2} className="hx-plan-action">
          {lab('Action item', 'ዝርዝር ተግባር')}
        </th>
        <th rowSpan={2} className="hx-plan-unit">
          {lab('Unit', 'መለኪያ')}
        </th>
        <th rowSpan={2} className="hx-plan-num">
          {isPlanMode ? lab('90-Day target', 'የ90 ቀናት ዒላማ') : lab('Quarter target', 'የሩብ ዓመት ዕቅድ')}
        </th>
        {!isPlanMode && (
          <th rowSpan={2} className="hx-plan-comparison-header">
            {lab('Month plan / report', 'ወርሃዊ ዕቅድ / ሪፖርት')}
          </th>
        )}
        {monthGroups.map((group) => (
          <th
            key={group.key}
            colSpan={group.weeks.length}
            className="hx-plan-month-header"
            title={group.label}
          >
            {group.label}
          </th>
        ))}
        {!isPlanMode && (
          <th rowSpan={2} className="hx-plan-num hx-plan-wow">
            {lab('WoW %', 'ሳምንት ለሳምንት')}
          </th>
        )}
        {showForecast && (
          <th rowSpan={2} className="hx-plan-pace-col">
            {lab('Pace forecast', 'የፍጥነት ትንበያ')}
          </th>
        )}
        {manage && (
          <th rowSpan={2} className="hx-plan-actions-header">
            {lab('Actions', 'እርምጃዎች')}
          </th>
        )}
      </tr>
      <tr>
        {visibleWeeks.map((week) => (
          <th
            key={week.id}
            className={`hx-plan-week ${week.sequence === focusWeek ? 'is-focus' : ''} ${week.state !== 'open' && !isPlanMode ? 'is-closed' : ''}`}
          >
            <button
              type="button"
              onClick={() => onSelectFocusWeek(week.sequence)}
              title={`${shortDate(week.starts_on)} → ${shortDate(week.ends_on)} · ${stateLabel(week.state)}`}
            >
              {weekMark(locale, week.sequence)}
              {week.state !== 'open' && !isPlanMode && <LockKeyhole size={11} aria-label={stateLabel(week.state)} />}
            </button>
          </th>
        ))}
      </tr>
    </thead>
  )
}
