import React from 'react'
import { CalendarDays, Check, Layers, Ruler, Search, Sparkles, X } from 'lucide-react'
import { localizedText, makeLab, weekMark, weekSpan } from '@/i18n'
import type { Locale } from '@/i18n'
import type { Bootstrap } from '@/lib/schemas'

export type ViewScope = 'overall' | 'cluster' | 'office'

export interface ExecutionToolbarProps {
  locale: Locale
  bootstrap: Bootstrap | null
  currentWeek: number
  focusWeek: number
  setFocusWeek: (week: number) => void
  filters: { search: string; office: number | 'all' }
  setFilters: (filters: Partial<{ search: string; office: number | 'all' }>) => void
  viewScope: ViewScope
  setViewScope: (scope: ViewScope) => void
  manage: boolean
  setManage: React.Dispatch<React.SetStateAction<boolean>>
  manageable: boolean
  canManageStructure: boolean
  onOpenAddCluster: () => void
  onOpenAddMetric: () => void
  onResetAddForms: () => void
  visibleWeeks: Array<{
    id: number
    sequence: number
    state: string
    starts_on: string
    ends_on: string
    month_id?: number
    month?: string
    month_am?: string
    month_translations?: any
  }>
}

export function ExecutionToolbar({
  locale,
  bootstrap,
  currentWeek,
  focusWeek,
  setFocusWeek,
  filters,
  setFilters,
  viewScope,
  setViewScope,
  manage,
  setManage,
  manageable,
  canManageStructure,
  onOpenAddCluster,
  onOpenAddMetric,
  onResetAddForms,
  visibleWeeks,
}: ExecutionToolbarProps) {
  const lab = makeLab(locale)
  const weeks = bootstrap?.weeks ?? []
  const currentInfo = weeks.find((w) => w.sequence === currentWeek)
  const currentMonthWeeks = currentInfo
    ? weeks.filter((w) => w.month_id === currentInfo.month_id)
    : []
  const firstShownWeek = visibleWeeks[0]?.sequence ?? 1
  const lastShownWeek = visibleWeeks[visibleWeeks.length - 1]?.sequence ?? firstShownWeek

  const monthLabel = (week?: { month?: string; month_am?: string; month_translations?: any }) =>
    week ? localizedText(week.month_translations, 'name', locale, week.month ?? '', week.month_am ?? '') : '—'

  const stateLabel = (state: string) =>
    state === 'open'
      ? lab('Open now', 'አሁን ክፍት')
      : state === 'upcoming'
        ? lab('Upcoming', 'ይቀርባል')
        : lab('Closed', 'ተዘግቷል')

  return (
    <>
      <div className="hx-exec-bar">
        <div className="hx-exec-period">
          <CalendarDays size={17} />
          <div>
            <strong>{bootstrap?.quarter.label}</strong>
            <span>
              {lab('current week', 'የአሁኑ ሳምንት')} {weekMark(locale, currentWeek)}
              {currentInfo &&
                ` · ${monthLabel(currentInfo)} · ${lab('week', 'ሳምንት')} ${currentInfo.month_week} ${lab('of', 'ከ')} ${currentMonthWeeks.length}`}
              {' · '}
              {weekSpan(locale, firstShownWeek, lastShownWeek)} {lab('shown', 'ታይቷል')}
            </span>
          </div>
        </div>

        <label className="hx-search">
          <Search size={15} aria-hidden="true" />
          <input
            value={filters.search}
            onChange={(event) => setFilters({ search: event.target.value })}
            placeholder={lab('Search plans or tags…', 'ዕቅዶችን ወይም መለያዎችን ይፈልጉ…')}
            aria-label={lab('Search plans or tags', 'ዕቅዶችን ወይም መለያዎችን ፈልግ')}
          />
          {filters.search && (
            <button aria-label={lab('Clear search', 'ፍለጋውን አጽዳ')} onClick={() => setFilters({ search: '' })}>
              <X size={14} />
            </button>
          )}
        </label>

        <label className="hx-select">
          <span>{lab('Viewing scope', 'የእይታ ወሰን')}</span>
          <select value={viewScope} onChange={(event) => setViewScope(event.target.value as ViewScope)}>
            <option value="overall">{lab('Overall', 'አጠቃላይ')}</option>
            <option value="cluster">{lab('My cluster', 'የእኔ ክላስተር')}</option>
            <option value="office">{lab('My office', 'የእኔ ጽ/ቤት')}</option>
          </select>
        </label>

        <label className="hx-select">
          <span>{lab('Office filter', 'የጽ/ቤት ማጣሪያ')}</span>
          <select
            value={filters.office}
            onChange={(event) =>
              setFilters({ office: event.target.value === 'all' ? 'all' : Number(event.target.value) })
            }
          >
            <option value="all">{lab('All offices', 'ሁሉም ጽ/ቤቶች')}</option>
            {bootstrap?.offices.map((office) => (
              <option key={office.id} value={office.id}>
                {localizedText(office.translations, 'name', locale, office.name, office.name_am)}
              </option>
            ))}
          </select>
        </label>

        <label className="hx-select">
          <span>{lab('Signed in as', 'የገቡበት ሚና')}</span>
          <select value="session" disabled>
            <option value="session">{bootstrap?.user.roles[0] ?? lab('Super administrator', 'ዋና አስተዳዳሪ')}</option>
          </select>
        </label>

        <label className="hx-select">
          <span>{lab('Active week', 'ንቁ ሳምንት')}</span>
          <select value={focusWeek} onChange={(event) => setFocusWeek(Number(event.target.value))}>
            {weeks.map((week) => (
              <option key={week.id} value={week.sequence}>
                {weekMark(locale, week.sequence)} · {monthLabel(week)} · {stateLabel(week.state)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {manage && manageable && (
        <div className="hx-in-table-edit-bar">
          <div className="hx-edit-bar-info">
            <span className="hx-edit-badge">
              <Sparkles size={13} /> {lab('Edit mode active', 'የማስተካከል ሁነታ ነቅቷል')}
            </span>
            <span className="hx-edit-hint">
              {lab(
                'Edit names, targets & metrics directly in the table. Use the + buttons in each cell to add offices, outcomes, and jobs.',
                'ስሞችን፣ ዒላማዎችን እና መለኪያዎችን በቀጥታ በሰንጠረዡ ውስጥ ያርትዑ። ጽ/ቤቶችን፣ ግቦችን እና ስራዎችን ለመጨመር በየረድፉ ያሉትን የ+ ምልክቶች ይጠቀሙ።',
              )}
            </span>
          </div>
          <div className="hx-edit-bar-actions">
            {canManageStructure && (
              <>
                <button
                  type="button"
                  className="hx-btn hx-btn-ghost hx-btn-small"
                  onClick={onOpenAddCluster}
                  title={lab('Create a new cluster', 'አዲስ ክላስተር ፍጠር')}
                >
                  <Layers size={13} /> {lab('New cluster', 'አዲስ ክላስተር')}
                </button>
                <button
                  type="button"
                  className="hx-btn hx-btn-ghost hx-btn-small"
                  onClick={onOpenAddMetric}
                  title={lab('Create a new metric unit', 'አዲስ የመለኪያ አሃድ')}
                >
                  <Ruler size={13} /> {lab('New metric', 'አዲስ መለኪያ')}
                </button>
              </>
            )}
            <button
              type="button"
              className="hx-btn hx-btn-primary hx-btn-small"
              onClick={() => {
                setManage(false)
                onResetAddForms()
              }}
            >
              <Check size={13} /> {lab('Done managing', 'አጠናቅቅ')}
            </button>
          </div>
        </div>
      )}
    </>
  )
}
