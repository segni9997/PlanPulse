import { useMemo, useState } from 'react'
import { ChevronDown, ChevronUp, Download, FileSpreadsheet, FileText, Presentation, Printer, RotateCcw, Search } from 'lucide-react'
import { toast } from 'sonner'

import { usePlanningCalendarQuery, useSaveThresholdsMutation, useThresholdsQuery } from '@/api/hadaf-api'
import { errorMessage } from '@/api/client'
import { ReportSettings } from '@/components/settings/report-settings'
import { CalendarDateField } from '@/components/ui/calendar-date-field'
import { Pagination } from '@/components/ui/pagination'
import { AiAnalyticsPanel } from '@/components/reports/ai-analytics-panel'
import { ExecutiveReportView } from '@/components/reports/executive-report-view'
import { ReportConfigModal } from '@/components/reports/report-config-modal'
import { useWorkspace } from '@/components/workspace-provider'
import { formatCycleLabel, formatCycleSubtitle, localizedText, makeLab, weekMark } from '@/i18n'
import type { Locale } from '@/i18n'
import { fmt, pct, shade, withAlpha } from '@/lib/format'
import type { ActionRow, StatusBand, ThresholdInput, Thresholds, Translations } from '@/lib/schemas'

const FALLBACK_THRESHOLDS: Thresholds = {
  green_min: 80,
  amber_min: 50,
  on_track_color: '#14958a',
  at_risk_color: '#d98b2b',
  lagging_color: '#c9453a',
  updated_at: null,
}

const BAND_TRACK: Record<StatusBand, string> = { on_track: 'is-on', at_risk: 'is-risk', lagging: 'is-lag' }
const BAND_PILL: Record<StatusBand, string> = {
  on_track: 'is-approved',
  at_risk: 'is-pending',
  lagging: 'is-returned',
}

/** The one rule shared by every bar, table and the Excel status column. */
function bandFor(percent: number, thresholds: Thresholds): StatusBand {
  if (percent >= thresholds.green_min) return 'on_track'
  if (percent >= thresholds.amber_min) return 'at_risk'
  return 'lagging'
}

interface Bucket {
  id: number
  name: string
  name_am: string
  color: string
  translations: Translations
  actions: number
  target: number
  actual: number
}

type Banded = Bucket & { completion: number; band: StatusBand }

/** Sum a set of actions into one row per cluster, office or any other grouping. */
function rollup(
  rows: ActionRow[],
  sequences: Set<number>,
  idOf: (row: ActionRow) => number,
  seed: (row: ActionRow) => Omit<Bucket, 'actions' | 'target' | 'actual'>,
): Bucket[] {
  const map = new Map<number, Bucket>()
  for (const row of rows) {
    const id = idOf(row)
    let bucket = map.get(id)
    if (!bucket) {
      bucket = { ...seed(row), actions: 0, target: 0, actual: 0 }
      map.set(id, bucket)
    }
    bucket.actions += 1
    bucket.target += row.target
    for (const cell of row.weeks) {
      if (sequences.has(cell.sequence)) bucket.actual += cell.actual
    }
  }
  return [...map.values()]
}

function withBand(buckets: Bucket[], thresholds: Thresholds): Banded[] {
  return buckets
    .map((bucket) => {
      const completion = bucket.target ? (bucket.actual / bucket.target) * 100 : 0
      return { ...bucket, completion, band: bandFor(completion, thresholds) }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}

type PeriodMode = 'quarterly' | 'monthly' | 'weekly' | 'upto' | 'custom'
type UptoKind = 'date' | 'week' | 'month'

export function ReportsPage({ locale }: { locale: Locale }) {
  const { overview, visibleRows, filters, setFilters, bootstrap, exportReport, can, notify } = useWorkspace()
  const lab = makeLab(locale)

  const { data: thresholdData } = useThresholdsQuery()
  const [saveThresholds, saveState] = useSaveThresholdsMutation()
  const thresholds = thresholdData ?? overview?.thresholds ?? FALLBACK_THRESHOLDS

  const { data: planningCalendar } = usePlanningCalendarQuery()
  const availableYears = planningCalendar?.years ?? []
  const allQuarters = useMemo(() => (planningCalendar?.years ?? []).flatMap((y) => y.quarters), [planningCalendar])
  const [selectedYearId, setSelectedYearId] = useState<number | null>(null)
  const [selectedQuarterId, setSelectedQuarterId] = useState<string>('all')

  const filteredQuarters = useMemo(() => {
    if (!selectedYearId) return allQuarters
    const y = availableYears.find((item) => item.id === selectedYearId)
    return y ? y.quarters : allQuarters
  }, [selectedYearId, availableYears, allQuarters])

  const weeks = bootstrap?.weeks ?? []

  const [periodMode, setPeriodMode] = useState<PeriodMode>('quarterly')
  const [selectedMonthId, setSelectedMonthId] = useState<number>(() => bootstrap?.months[0]?.id || 0)
  const [officePage, setOfficePage] = useState(1)
  const [clusterPage, setClusterPage] = useState(1)
  const OFFICE_PAGE_SIZE = 10
  const CLUSTER_PAGE_SIZE = 10
  const [configOpen, setConfigOpen] = useState(false)
  const [configFormat, setConfigFormat] = useState<'docx' | 'pdf' | 'pptx'>('docx')
  const [clusterBreakdownOpen, setClusterBreakdownOpen] = useState(false)
  const [drillState, setDrillState] = useState<{ level: 'overall' | 'cluster' | 'office'; cluster?: number; office?: number }>({
    level: 'overall',
  })
  const [selectedWeekSeq, setSelectedWeekSeq] = useState<number>(() => overview?.quarter.current_week || 1)
  const [uptoKind, setUptoKind] = useState<UptoKind>('date')
  const [uptoWeekSeq, setUptoWeekSeq] = useState<number>(() => overview?.quarter.current_week || 1)
  const [uptoMonthId, setUptoMonthId] = useState<number>(() => bootstrap?.months[0]?.id || 0)
  const [uptoDate, setUptoDate] = useState<string>('')

  function handleSelectPeriodMode(mode: PeriodMode) {
    setPeriodMode(mode)
    if (mode === 'quarterly') {
      setSelectedYearId(null)
      setSelectedQuarterId('all')
      setFilters({ start: '', end: '' })
      toast.info(lab('Showing entire quarter report.', 'ሙሉ የሩብ ዓመት ሪፖርት እየታየ ነው።'))
    } else if (mode === 'monthly') {
      const mId = selectedMonthId || bootstrap?.months[0]?.id || 0
      applyMonthFilter(mId)
    } else if (mode === 'weekly') {
      const wSeq = selectedWeekSeq || overview?.quarter.current_week || 1
      applyWeekFilter(wSeq)
    } else if (mode === 'upto') {
      if (uptoKind === 'date') {
        const d = uptoDate || weeks[0]?.ends_on || ''
        if (d) applyUptoDate(d)
      } else if (uptoKind === 'week') {
        applyUptoWeek(uptoWeekSeq)
      } else {
        applyUptoMonth(uptoMonthId)
      }
    }
  }

  function applyMonthFilter(monthId: number) {
    setSelectedMonthId(monthId)
    const month = bootstrap?.months.find((m) => m.id === monthId)
    const monthWeeks = weeks.filter((w) => w.month_id === monthId || w.month === month?.name)
    if (monthWeeks.length > 0) {
      setFilters({ start: monthWeeks[0].starts_on, end: monthWeeks[monthWeeks.length - 1].ends_on })
      const mName = localizedText(month?.translations, 'name', locale, month?.name || '', month?.name_am || '')
      toast.info(lab(`Filtered to Month: ${mName}`, `ወደ ወር፡ ${mName} ተጣርቷል`))
    }
  }

  function applyWeekFilter(weekSeq: number) {
    setSelectedWeekSeq(weekSeq)
    const w = weeks.find((item) => item.sequence === weekSeq)
    if (w) {
      setFilters({ start: w.starts_on, end: w.ends_on })
      toast.info(lab(`Filtered to Week ${weekSeq} (${w.starts_on} – ${w.ends_on})`, `ወደ ሳምንት ${weekSeq} ተጣርቷል`))
    }
  }

  function applyUptoDate(targetDate: string) {
    setUptoDate(targetDate)
    const qStart = bootstrap?.quarter?.start_date || weeks[0]?.starts_on || ''
    setFilters({ start: qStart, end: targetDate })
    toast.info(lab(`Filtered up to date: ${targetDate} (cumulative)`, `እስከ ${targetDate} ድረስ ተጣርቷል (ድምር)`))
  }

  function applyUptoWeek(weekSeq: number) {
    setUptoWeekSeq(weekSeq)
    const w = weeks.find((item) => item.sequence === weekSeq)
    const qStart = bootstrap?.quarter?.start_date || weeks[0]?.starts_on || ''
    if (w) {
      setFilters({ start: qStart, end: w.ends_on })
      toast.info(lab(`Filtered up to Week ${weekSeq} (${w.ends_on}) (cumulative)`, `እስከ ሳምንት ${weekSeq} ድረስ ተጣርቷል (ድምር)`))
    }
  }

  function applyUptoMonth(monthId: number) {
    setUptoMonthId(monthId)
    const month = bootstrap?.months.find((m) => m.id === monthId)
    const monthWeeks = weeks.filter((w) => w.month_id === monthId || w.month === month?.name)
    const qStart = bootstrap?.quarter?.start_date || weeks[0]?.starts_on || ''
    if (monthWeeks.length > 0) {
      setFilters({ start: qStart, end: monthWeeks[monthWeeks.length - 1].ends_on })
      const mName = localizedText(month?.translations, 'name', locale, month?.name || '', month?.name_am || '')
      toast.info(lab(`Filtered up to Month: ${mName} (cumulative)`, `እስከ ወር፡ ${mName} ድረስ ተጣርቷል (ድምር)`))
    }
  }

  function handleResetFilters() {
    setPeriodMode('quarterly')
    setFilters({ search: '', office: 'all', cluster: 'all', subcity: 'all', start: '', end: '', status: 'all' })
    toast.info(lab('Filters reset to default.', 'ማጣሪያዎች ወደ ነባሪ ተመልሰዋል።'))
  }
  // Weeks outside the chosen dates disappear from every table, export and bar.
  const rangeWeeks = useMemo(
    () =>
      weeks.filter(
        (week) =>
          (!filters.start || week.ends_on >= filters.start) && (!filters.end || week.starts_on <= filters.end),
      ),
    [weeks, filters.start, filters.end],
  )
  const sequences = useMemo(() => new Set(rangeWeeks.map((week) => week.sequence)), [rangeWeeks])

  const totals = useMemo(() => {
    let target = 0
    let actual = 0
    let cells = 0
    let filled = 0
    for (const row of visibleRows) {
      target += row.target
      for (const cell of row.weeks) {
        if (!sequences.has(cell.sequence)) continue
        actual += cell.actual
        cells += 1
        if (cell.actual > 0) filled += 1
      }
    }
    return { target, actual, cells, filled }
  }, [visibleRows, sequences])

  const bars = useMemo(() => {
    let running = 0
    return rangeWeeks.map((week) => {
      const actual = visibleRows.reduce(
        (sum, row) => sum + (row.weeks.find((cell) => cell.sequence === week.sequence)?.actual ?? 0),
        0,
      )
      running += actual
      const completion = totals.target ? (running / totals.target) * 100 : 0
      return { sequence: week.sequence, actual, completion, band: bandFor(completion, thresholds) }
    })
  }, [rangeWeeks, visibleRows, totals.target, thresholds])

  const maxWeek = Math.max(...bars.map((point) => point.actual), 1)

  const clusters = useMemo(
    () =>
      withBand(
        rollup(visibleRows, sequences, (row) => row.cluster_id, (row) => ({
          id: row.cluster_id,
          name: row.cluster,
          name_am: row.cluster_am,
          color: row.cluster_color,
          translations: row.translations?.cluster ?? {},
        })),
        thresholds,
      ),
    [visibleRows, sequences, thresholds],
  )

  const offices = useMemo(
    () =>
      withBand(
        rollup(visibleRows, sequences, (row) => row.office_id, (row) => ({
          id: row.office_id,
          name: row.office,
          name_am: row.office_am,
          color: row.cluster_color,
          translations: row.translations?.office ?? {},
        })),
        thresholds,
      ).filter((office) => filters.status === 'all' || office.band === filters.status),
    [visibleRows, sequences, thresholds, filters.status],
  )

  const totalOfficePages = Math.max(1, Math.ceil(offices.length / OFFICE_PAGE_SIZE))
  const safeOfficePage = Math.min(officePage, totalOfficePages)
  const officeOffset = (safeOfficePage - 1) * OFFICE_PAGE_SIZE
  const pagedOffices = useMemo(
    () => offices.slice(officeOffset, officeOffset + OFFICE_PAGE_SIZE),
    [offices, officeOffset],
  )

  const totalClusterPages = Math.max(1, Math.ceil(clusters.length / CLUSTER_PAGE_SIZE))
  const safeClusterPage = Math.min(clusterPage, totalClusterPages)
  const clusterOffset = (safeClusterPage - 1) * CLUSTER_PAGE_SIZE
  const pagedClusters = useMemo(
    () => clusters.slice(clusterOffset, clusterOffset + CLUSTER_PAGE_SIZE),
    [clusters, clusterOffset],
  )

  const completion = totals.target ? pct(totals.actual, totals.target) : 0
  const subCities = bootstrap?.subcities ?? []
  const mayEditThresholds = can('SUMMARY_REPORT', 'EXPORT') && can('PLAN', 'UPDATE')

  // The palette saved in the settings panel, used by every bar, track and pill.
  const bandColors = useMemo(
    () => ({
      on_track: thresholds.on_track_color,
      at_risk: thresholds.at_risk_color,
      lagging: thresholds.lagging_color,
    }),
    [thresholds.on_track_color, thresholds.at_risk_color, thresholds.lagging_color],
  )
  const paint = (band: StatusBand) => bandColors[band]
  const wash = (band: StatusBand) => {
    const color = bandColors[band]
    return { color, background: withAlpha(color, 0.13), borderColor: withAlpha(color, 0.42) }
  }
  const rise = (band: StatusBand) =>
    `linear-gradient(180deg, ${withAlpha(bandColors[band], 0.7)}, ${shade(bandColors[band])})`

  async function handleSaveThresholds(input: ThresholdInput) {
    try {
      await saveThresholds(input).unwrap()
      notify(
        lab(
          'Thresholds saved. Bars, tables and exports now use them.',
          'ገደቦቹ ተቀምጠዋል። አሞሌዎች፣ ሠንጠረዦችና ማውጣቶች አሁን እነሱን ይጠቀማሉ።',
        ),
      )
      return true
    } catch (cause) {
      notify(errorMessage(cause))
      return false
    }
  }

  if (!overview) return null

  return (
    <section className={`hx-section ${locale === 'am' ? 'amharic-report is-amharic' : ''}`} data-lang={locale}>
      <div className="hx-section-head">
        <div>
          <div className="hx-eyebrow">{formatCycleLabel(overview.quarter, locale)}</div>
          <h1>{lab('Reports & export', 'ሪፖርቶች እና ማውጣት')}</h1>
          <p>
            {lab(
              'Every bar is coloured by the same two cut-offs and the palette saved below: on track, at risk or lagging. The Excel file keeps the header frozen, sizes each column and paints the status cell with the same colours.',
              'እያንዳንዱ አሞሌ በአንድ ደንብና ከታች በተቀመጠው ቀለም መሰረት ይቀለማል፡ በትርፍ ጊዜ፣ አደጋ ላይ ወይም ወደኋላ። የExcel ፋይሉ ራስጌውን በመያዝ እያንዳንዱን አምድ ያስተካክላል፤ የሁኔታ ሴሉንም በእነዚህ ቀለሞች ይቀባል።',
            )}
          </p>
        </div>
        <div className="hx-head-actions">
          <button className="hx-btn hx-btn-primary" onClick={() => exportReport('xlsx', locale)} title={lab('Download Excel spreadsheet', 'Excel ሰንጠረዥ አውርድ')}>
            <FileSpreadsheet size={15} /> {lab('Excel', 'Excel')}
          </button>
          <button className="hx-btn hx-btn-ghost" onClick={() => exportReport('docx', locale)} title={lab('Download Word document with analysis', 'የWord ሰነድ ከትንተና ጋር አውርድ')}>
            <FileText size={15} /> {lab('Word', 'Word')}
          </button>
          <button
            className="hx-btn hx-btn-ghost"
            onClick={() => exportReport('pptx', locale, { level: drillState.level, cluster: drillState.cluster, office: drillState.office, include_ai: true })}
            title={lab('Download PowerPoint presentation', 'የPowerPoint (PPT) ገለጻ አውርድ')}
          >
            <Presentation size={15} /> {lab('PPT', 'PPT')}
          </button>
          <button className="hx-btn hx-btn-ghost" onClick={() => exportReport('pdf', locale)} title={lab('Print / PDF report', 'የPDF ሪፖርት / አትም')}>
            <Printer size={15} /> {lab('PDF', 'PDF')}
          </button>
          <button className="hx-btn hx-btn-ghost" onClick={() => exportReport('csv', locale)} title={lab('Download CSV data', 'CSV አውርድ')}>
            <Download size={15} /> {lab('CSV', 'CSV')}
          </button>
        </div>
      </div>

      <article className="hx-panel">
        <div className="hx-period-bar">
          <div className="hx-period-tabs">
            <button
              type="button"
              className={periodMode === 'quarterly' ? 'is-active' : ''}
              onClick={() => handleSelectPeriodMode('quarterly')}
            >
              {lab('Quarterly', 'ሩብ ዓመት')}
            </button>
            <button
              type="button"
              className={periodMode === 'monthly' ? 'is-active' : ''}
              onClick={() => handleSelectPeriodMode('monthly')}
            >
              {lab('Monthly', 'በወር')}
            </button>
            <button
              type="button"
              className={periodMode === 'weekly' ? 'is-active' : ''}
              onClick={() => handleSelectPeriodMode('weekly')}
            >
              {lab('Weekly', 'በሳምንት')}
            </button>
            {/* 
            <button
              type="button"
              className={periodMode === 'upto' ? 'is-active' : ''}
              onClick={() => handleSelectPeriodMode('upto')}
            >
              {lab('Up to', 'እስከ')}
            </button> 
            */}
            <button
              type="button"
              className={periodMode === 'custom' ? 'is-active' : ''}
              onClick={() => handleSelectPeriodMode('custom')}
            >
              {lab('Custom Range', 'ብጁ ክልል')}
            </button>
          </div>

          <div className="hx-period-subfilters">
            {periodMode === 'quarterly' && (
              <>
                {availableYears.length > 0 && (
                  <label className="hx-select">
                    <span>{lab('Fiscal Year', 'የበጀት ዓመት')}</span>
                    <select
                      value={selectedYearId ?? 'all'}
                      onChange={(e) => {
                        const val = e.target.value
                        const yId = val === 'all' ? null : Number(val)
                        setSelectedYearId(yId)
                        setSelectedQuarterId('all')
                        if (yId === null) {
                          setFilters({ start: '', end: '' })
                        } else {
                          const y = availableYears.find((item) => item.id === yId)
                          if (y) {
                            setFilters({ start: y.start_date, end: y.end_date })
                            toast.info(lab(`Filtered to Fiscal Year ${y.year}`, `ወደ ${y.year} የበጀት ዓመት ተጣርቷል`))
                          }
                        }
                      }}
                    >
                      <option value="all">{lab('Current / All Years', 'የአሁኑ / ሁሉም ዓመታት')}</option>
                      {availableYears.map((y) => (
                        <option key={y.id} value={y.id}>
                          {y.label} ({y.start_date} – {y.end_date})
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <label className="hx-select">
                  <span>{lab('Quarter Category', 'የሩብ ዓመት ዝርዝር')}</span>
                  <select
                    value={selectedQuarterId}
                    onChange={(e) => {
                      const val = e.target.value
                      setSelectedQuarterId(val)
                      if (val === 'all') {
                        if (selectedYearId) {
                          const y = availableYears.find((item) => item.id === selectedYearId)
                          if (y) setFilters({ start: y.start_date, end: y.end_date })
                          else setFilters({ start: '', end: '' })
                        } else {
                          setFilters({ start: '', end: '' })
                        }
                      } else {
                        const q = filteredQuarters.find((item) => String(item.id) === val)
                        if (q) {
                          setFilters({ start: q.start_date, end: q.end_date })
                          toast.info(lab(`Filtered to ${q.label}`, `ወደ ${q.label} ተጣርቷል`))
                        }
                      }
                    }}
                  >
                    <option value="all">{lab('All Quarters / Active', 'ሁሉም ሩብ ዓመታት / ገባሪ')}</option>
                    {filteredQuarters.map((q) => (
                      <option key={q.id} value={String(q.id)}>
                        {q.label} ({q.start_date} – {q.end_date}) {q.is_active ? `[${lab('Active', 'ገባሪ')}]` : ''}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}

            {periodMode === 'monthly' && (
              <label className="hx-select">
                <span>{lab('Select Month', 'ወር ይምረጡ')}</span>
                <select
                  value={selectedMonthId}
                  onChange={(e) => applyMonthFilter(Number(e.target.value))}
                >
                  {bootstrap?.months.map((m) => (
                    <option key={m.id} value={m.id}>
                      {localizedText(m.translations, 'name', locale, m.name, m.name_am)}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {periodMode === 'weekly' && (
              <label className="hx-select">
                <span>{lab('Select Week', 'ሳምንት ይምረጡ')}</span>
                <select
                  value={selectedWeekSeq}
                  onChange={(e) => applyWeekFilter(Number(e.target.value))}
                >
                  {weeks.map((w) => (
                    <option key={w.sequence} value={w.sequence}>
                      {weekMark(locale, w.sequence)} ({w.starts_on} – {w.ends_on})
                    </option>
                  ))}
                </select>
              </label>
            )}

            {/* 
            {periodMode === 'upto' && (
              <div className="hx-upto-group">
                <label className="hx-select">
                  <span>{lab('Cumulative By', 'የማጠቃለያ አይነት')}</span>
                  <select
                    value={uptoKind}
                    onChange={(e) => {
                      const kind = e.target.value as UptoKind
                      setUptoKind(kind)
                      if (kind === 'date' && uptoDate) applyUptoDate(uptoDate)
                      else if (kind === 'week') applyUptoWeek(uptoWeekSeq)
                      else if (kind === 'month') applyUptoMonth(uptoMonthId)
                    }}
                  >
                    <option value="date">{lab('Up to Date (N Date)', 'እስከ ቀን (ብጁ ቀን)')}</option>
                    <option value="week">{lab('Up to Week', 'እስከ ሳምንት')}</option>
                    <option value="month">{lab('Up to Month', 'እስከ ወር')}</option>
                  </select>
                </label>

                {uptoKind === 'date' && (
                  <label className="hx-select is-range">
                    <span>{lab('Cut-off Date', 'የማጠቃለያ ቀን')}</span>
                    <CalendarDateField
                      value={filters.end || uptoDate}
                      onChange={(value) => applyUptoDate(value)}
                      locale={locale}
                      ariaLabel={lab('Up to date', 'እስከ ቀን')}
                    />
                  </label>
                )}

                {uptoKind === 'week' && (
                  <label className="hx-select">
                    <span>{lab('Up to Week N', 'እስከ ሳምንት')}</span>
                    <select
                      value={uptoWeekSeq}
                      onChange={(e) => applyUptoWeek(Number(e.target.value))}
                    >
                      {weeks.map((w) => (
                        <option key={w.sequence} value={w.sequence}>
                          {lab(`Up to Week ${w.sequence}`, `እስከ ሳምንት ${w.sequence}`)} ({w.ends_on})
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {uptoKind === 'month' && (
                  <label className="hx-select">
                    <span>{lab('Up to Month', 'እስከ ወር')}</span>
                    <select
                      value={uptoMonthId}
                      onChange={(e) => applyUptoMonth(Number(e.target.value))}
                    >
                      {bootstrap?.months.map((m) => (
                        <option key={m.id} value={m.id}>
                          {lab('Up to', 'እስከ')} {localizedText(m.translations, 'name', locale, m.name, m.name_am)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            )} 
            */}

            <label className="hx-select is-range">
              <span>{lab('From', 'ከ')}</span>
              <CalendarDateField
                value={filters.start}
                onChange={(value) => {
                  setFilters({ start: value })
                  if (value || filters.end) {
                    setPeriodMode('custom')
                  } else {
                    setPeriodMode('quarterly')
                  }
                }}
                locale={locale}
                ariaLabel={lab('Report period start', 'የሪፖርት ጊዜ መጀመሪያ')}
              />
            </label>
            <label className="hx-select is-range">
              <span>{lab('To', 'እስከ')}</span>
              <CalendarDateField
                value={filters.end}
                onChange={(value) => {
                  setFilters({ end: value })
                  if (filters.start || value) {
                    setPeriodMode('custom')
                  } else {
                    setPeriodMode('quarterly')
                  }
                }}
                locale={locale}
                ariaLabel={lab('Report period end', 'የሪፖርት ጊዜ ማብቂያ')}
              />
            </label>
          </div>
        </div>

        <div className="hx-toolbar hx-report-filters">
          {subCities.length > 1 && (
            <label className="hx-select">
              <span>{lab('Sub-city', 'ክፍለ ከተማ')}</span>
              <select
                value={filters.subcity}
                onChange={(event) =>
                  setFilters({ subcity: event.target.value === 'all' ? 'all' : Number(event.target.value) })
                }
              >
                <option value="all">{lab('All sub-cities', 'ሁሉም ክፍለ ከተማዎች')}</option>
                {subCities.map((subcity) => (
                  <option key={subcity.id} value={subcity.id}>
                    {localizedText(subcity.translations, 'name', locale, subcity.name, subcity.name_am)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="hx-select">
            <span>{lab('Cluster', 'ክላስተር')}</span>
            <select
              value={filters.cluster}
              onChange={(event) => {
                const nextCluster = event.target.value === 'all' ? 'all' : Number(event.target.value)
                const currentOffice = bootstrap?.offices.find((o) => o.id === filters.office)
                const keepOffice =
                  nextCluster === 'all' || (currentOffice && currentOffice.cluster_id === nextCluster)
                setFilters({
                  cluster: nextCluster,
                  office: keepOffice ? filters.office : 'all',
                })
                setOfficePage(1)
              }}
            >
              <option value="all">{lab('All clusters', 'ሁሉም ክላስተሮች')}</option>
              {(bootstrap?.clusters ?? [])
                .filter((c) => filters.subcity === 'all' || c.subcity_id === filters.subcity)
                .map((cluster) => (
                  <option key={cluster.id} value={cluster.id}>
                    {localizedText(cluster.translations, 'name', locale, cluster.name, cluster.name_am)}
                  </option>
                ))}
            </select>
          </label>
          <label className="hx-select">
            <span>{lab('Office', 'ጽ/ቤት')}</span>
            <select
              value={filters.office}
              onChange={(event) => {
                const nextOffice = event.target.value === 'all' ? 'all' : Number(event.target.value)
                const found = bootstrap?.offices.find((o) => o.id === nextOffice)
                setFilters({
                  office: nextOffice,
                  cluster: found ? found.cluster_id : filters.cluster,
                })
                setOfficePage(1)
              }}
            >
              <option value="all">{lab('All offices', 'ሁሉም ጽ/ቤቶች')}</option>
              {(bootstrap?.offices ?? [])
                .filter(
                  (o) =>
                    (filters.cluster === 'all' || o.cluster_id === filters.cluster) &&
                    (filters.subcity === 'all' || o.subcity_id === filters.subcity),
                )
                .map((office) => (
                  <option key={office.id} value={office.id}>
                    {localizedText(office.translations, 'name', locale, office.name, office.name_am)}
                  </option>
                ))}
            </select>
          </label>
          <label className="hx-select">
            <span>{lab('Office status', 'የጽ/ቤት ሁኔታ')}</span>
            <select
              value={filters.status}
              onChange={(event) => setFilters({ status: event.target.value as typeof filters.status })}
            >
              <option value="all">{lab('All statuses', 'ሁሉም ሁኔታዎች')}</option>
              <option value="on_track">{lab('On track', 'በትርፍ ጊዜ')}</option>
              <option value="at_risk">{lab('At risk', 'አደጋ ላይ')}</option>
              <option value="lagging">{lab('Lagging', 'ወደኋላ')}</option>
            </select>
          </label>
          <label className="hx-search">
            <Search size={15} />
            <input
              value={filters.search}
              onChange={(event) => setFilters({ search: event.target.value })}
              placeholder={lab('Search to narrow the report', 'ሪፖርቱን ለማጠበብ ይፈልጉ')}
              aria-label={lab('Search report', 'ሪፖርት ፈልግ')}
            />
          </label>
          <button
            className="hx-btn hx-btn-ghost"
            onClick={handleResetFilters}
          >
            <RotateCcw size={15} /> {lab('Reset', 'አጽዳ')}
          </button>
        </div>
      </article>

      <div className="hx-kpi-grid">
        <article className="hx-kpi">
          <p>{lab('Actions in scope', 'በውስጥ ያሉ ተግባራት')}</p>
          <strong>{visibleRows.length}</strong>
          <small>{lab(`${bootstrap?.offices.length ?? 0} offices visible to you`, `እርስዎ የሚያዩት ${bootstrap?.offices.length ?? 0} ጽ/ቤቶች`)}</small>
        </article>
        <article className="hx-kpi">
          <p>{lab('Quarter target', 'የሩብ ዓመት ዒላማ')}</p>
          <strong>{fmt(totals.target)}</strong>
          <small>{lab(`${rangeWeeks.length} weeks in view`, `በእይታ ያሉ ${rangeWeeks.length} ሳምንታት`)}</small>
        </article>
        <article className="hx-kpi">
          <p>{lab('Recorded', 'የተመዘገበ')}</p>
          <strong>{fmt(totals.actual)}</strong>
          <small>{lab(`${fmt(completion)}% of target`, `ከዒላማው ${fmt(completion)}%`)}</small>
        </article>
        <article className="hx-kpi">
          <p>{lab('Week cells filled', 'የተሞሉ ሳምንታዊ ሴሎች')}</p>
          <strong>{totals.filled}</strong>
          <small>{lab(`of ${totals.cells} in the period`, `በጊዜው ውስጥ ከ${totals.cells}`)}</small>
        </article>
      </div>

      <div className="hx-overview-grid">
        <article className="hx-panel">
          <header className="hx-panel-head">
            <div>
              <h2>{lab('Weekly volume', 'ሳምንታዊ መጠን')}</h2>
              <p>
                {lab(
                  'Height is the volume of the week, colour is the completion so far.',
                  'ቁመቱ የሳምንቱ መጠን ነው፤ ቀለሙ እስከዚህ ድረስ የተጠናቀቀውን ያሳያል።',
                )}
              </p>
            </div>
            <span className={`hx-pill ${BAND_PILL[bandFor(completion, thresholds)]}`} style={wash(bandFor(completion, thresholds))}>
              {lab(`${fmt(completion)}% done`, `${fmt(completion)}% ተጠናቅቋል`)}
            </span>
          </header>
          <div className="hx-bars">
            {bars.map((point) => (
              <div
                key={point.sequence}
                className="hx-bar"
                title={lab(
                  `Week ${point.sequence}: ${fmt(point.actual)} recorded, ${fmt(point.completion)}% of target`,
                  `ሳምንት ${point.sequence}፡ ${fmt(point.actual)} ተመዝግቧል፣ ከዒላማው ${fmt(point.completion)}%`,
                )}
              >
                <span
                  className={BAND_TRACK[point.band]}
                  style={{ height: `${Math.max((point.actual / maxWeek) * 100, 2)}%`, background: rise(point.band) }}
                />
                <small>{weekMark(locale, point.sequence)}</small>
              </div>
            ))}
          </div>
          <div className="hx-legend-row">
            <span>
              <i className="hx-band-dot is-on" style={{ background: paint('on_track') }} /> {lab(`On track ≥ ${thresholds.green_min}%`, `በትርፍ ጊዜ ≥ ${thresholds.green_min}%`)}
            </span>
            <span>
              <i className="hx-band-dot is-risk" style={{ background: paint('at_risk') }} /> {lab(`At risk ≥ ${thresholds.amber_min}%`, `አደጋ ላይ ≥ ${thresholds.amber_min}%`)}
            </span>
            <span>
              <i className="hx-band-dot is-lag" style={{ background: paint('lagging') }} /> {lab('Lagging', 'ወደኋላ')}
            </span>
            <span className="hx-legend-value">
              {lab(
                `${rangeWeeks.length} of ${overview.quarter.weeks} weeks`,
                `ከ${overview.quarter.weeks} ሳምንታት ${rangeWeeks.length}`,
              )}
            </span>
          </div>
        </article>

        <article className="hx-panel">
          <header className="hx-panel-head">
            <div>
              <h2>{lab('Cluster breakdown', 'የክላስተር ዝርዝር')}</h2>
              <p>{lab('Completion by cluster for the selected weeks', 'በተመረጡት ሳምንታት በክላስተር የተጠናቀቀው')}</p>
            </div>
            <button
              type="button"
              className="hx-btn hx-btn-ghost"
              onClick={() => setClusterBreakdownOpen((prev) => !prev)}
              aria-expanded={clusterBreakdownOpen}
            >
              {clusterBreakdownOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              {clusterBreakdownOpen
                ? lab('Collapse', 'ሰብስብ')
                : lab(`Expand (${clusters.length})`, `ክፈት (${clusters.length})`)}
            </button>
          </header>
          {clusterBreakdownOpen && (
            <>
              <table className="hx-table">
                <thead>
                  <tr>
                    <th>{lab('Cluster', 'ክላስተር')}</th>
                    <th>{lab('Actions', 'ተግባራት')}</th>
                    <th>{lab('Completion', 'ማጠናቀቅ')}</th>
                    <th>{lab('Status', 'ሁኔታ')}</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedClusters.map((cluster) => (
                    <tr key={cluster.id}>
                      <td>
                        <i className={`hx-dot color-${cluster.color}`} />{' '}
                        <span>
                          {localizedText(cluster.translations, 'name', locale, cluster.name, cluster.name_am)}
                          <small>{lab(`${cluster.actions} actions · ${fmt(cluster.target)} target`, `${cluster.actions} ተግባራት · ዒላማ ${fmt(cluster.target)}`)}</small>
                        </span>
                      </td>
                      <td>{cluster.actions}</td>
                      <td>
                        <div className="hx-mini-track">
                          <span
                            className={BAND_TRACK[cluster.band]}
                            style={{ width: `${cluster.completion}%`, background: paint(cluster.band) }}
                          />
                        </div>
                        <small>{fmt(cluster.completion)}%</small>
                      </td>
                      <td>
                        <span className={`hx-pill ${BAND_PILL[cluster.band]}`} style={wash(cluster.band)}>
                          {cluster.band === 'on_track'
                            ? lab('On track', 'በትርፍ ጊዜ')
                            : cluster.band === 'at_risk'
                              ? lab('At risk', 'አደጋ ላይ')
                              : lab('Lagging', 'ወደኋላ')}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {clusters.length > CLUSTER_PAGE_SIZE && (
                <Pagination
                  count={clusters.length}
                  limit={CLUSTER_PAGE_SIZE}
                  offset={clusterOffset}
                  onOffsetChange={(nextOffset) => setClusterPage(Math.floor(nextOffset / CLUSTER_PAGE_SIZE) + 1)}
                  locale={locale}
                />
              )}
            </>
          )}
        </article>
      </div>

      <article className="hx-panel">
        <header className="hx-panel-head">
          <div>
            <h2>{lab('Office progress', 'የጽ/ቤት እድገት')}</h2>
            <p>{lab('Every office inside the filters, with its own colour band', 'በማጣሪያዎቹ ውስጥ ያሉ ጽ/ቤቶች ከራሳቸው ቀለም ጋር')}</p>
          </div>
          <span className="hx-pill">
            {lab(`${offices.length} shown`, `${offices.length} ታይተዋል`)}
          </span>
        </header>
        <table className="hx-table">
          <thead>
            <tr>
              <th>{lab('Office', 'ጽ/ቤት')}</th>
              <th>{lab('Actions', 'ተግባራት')}</th>
              <th>{lab('Target', 'ዒላማ')}</th>
              <th>{lab('Recorded', 'የተመዘገበ')}</th>
              <th>{lab('Completion', 'ማጠናቀቅ')}</th>
              <th>{lab('Status', 'ሁኔታ')}</th>
            </tr>
          </thead>
          <tbody>
            {offices.length === 0 && (
              <tr>
                <td colSpan={6} className="hx-muted">
                  {lab('No office lands in this band for the selected weeks.', 'በተመረጡት ሳምንታት በዚህ ሁኔታ ውስጥ የሚገኝ ጽ/ቤት የለም።')}
                </td>
              </tr>
            )}
            {pagedOffices.map((office) => (
              <tr key={office.id}>
                <td>{localizedText(office.translations, 'name', locale, office.name, office.name_am)}</td>
                <td>{office.actions}</td>
                <td>{fmt(office.target)}</td>
                <td>{fmt(office.actual)}</td>
                <td>
                  <div className="hx-mini-track">
                    <span
                      className={BAND_TRACK[office.band]}
                      style={{ width: `${office.completion}%`, background: paint(office.band) }}
                    />
                  </div>
                  <small>{fmt(office.completion)}%</small>
                </td>
                <td>
                  <span className={`hx-pill ${BAND_PILL[office.band]}`} style={wash(office.band)}>
                    {office.band === 'on_track'
                      ? lab('On track', 'በትርፍ ጊዜ')
                      : office.band === 'at_risk'
                        ? lab('At risk', 'አደጋ ላይ')
                        : lab('Lagging', 'ወደኋላ')}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {offices.length > OFFICE_PAGE_SIZE && (
          <Pagination
            count={offices.length}
            limit={OFFICE_PAGE_SIZE}
            offset={officeOffset}
            onOffsetChange={(nextOffset) => setOfficePage(Math.floor(nextOffset / OFFICE_PAGE_SIZE) + 1)}
            locale={locale}
          />
        )}
      </article>

      <ExecutiveReportView
        locale={locale}
        start={filters.start}
        end={filters.end}
        filterCluster={filters.cluster}
        filterOffice={filters.office}
        onExportPptx={() =>
          exportReport('pptx', locale, {
            level: drillState.level,
            cluster: drillState.cluster,
            office: drillState.office,
            include_ai: true,
          })
        }
      />

      <AiAnalyticsPanel
        locale={locale}
        start={filters.start}
        end={filters.end}
        filterCluster={filters.cluster}
        filterOffice={filters.office}
        onDrillLevelChange={setDrillState}
      />

      <div className="hx-report-tail">
        <article className="hx-panel hx-export-panel">
          <div>
            <h2>{lab('Export', 'ማውጣት')}</h2>
            <p>
              {lab(
                'The file mirrors the filters above, from the date range to the office status.',
                'ፋይሉ ከላይ ያሉትን ማጣሪያዎች ያንጸባርቃል፣ ከቀን ክልሉ እስከ ጽ/ቤት ሁኔታ።',
              )}
            </p>
            <ul className="hx-export-notes">
              <li>{lab('Excel (.xlsx): Frozen headers, custom widths and full 90-day matrix', 'Excel (.xlsx)፡ የተጣበቀ ራስጌ፣ ተስማሚ ስፋቶች እና ሙሉ የ90 ቀናት ሰንጠረዥ')}</li>
              <li>{lab('Excel Workbook: Multi-sheet analytics with Summary, Cluster/Office, Woreda & Formulas', 'Excel Workbook፡ ማጠቃለያ፣ ክላስተር/ጽ/ቤት፣ ወረዳ እና ቀመሮች ያሉት ባለብዙ ገጽ ፋይል')}</li>
              <li>{lab('Word (.docx) & PDF: Configurable 18-section executive report with dynamic Table of Contents', 'Word (.docx) እና PDF፡ በ18 ክፍሎች የሚመረጥ ሪፖርት ከተለዋዋጭ ማውጫ ጋር')}</li>
              <li>{lab('PowerPoint (.pptx): Executive 16:9 slide deck with KPIs, charts, progress bars & Woreda rankings', 'PowerPoint (.pptx)፡ KPI፣ ግራፎች፣ የአፈጻጸም አሞሌዎች እና የወረዳ ደረጃ ያለው የገለጻ ፋይል')}</li>
              <li>{lab('Status column painted with the workspace colour thresholds', 'የሁኔታ አምድ በስራ ቦታው የገደብ ቀለሞች የተቀባ')}</li>
            </ul>
          </div>
          <div className="hx-export-card">
            <FileSpreadsheet size={22} />
            <strong>{lab(`${visibleRows.length} actions in the file`, `${visibleRows.length} ተግባራት በፋይሉ ውስጥ`)}</strong>
            <span>{lab(`${rangeWeeks.length} week columns · total · completion · status`, `${rangeWeeks.length} የሳምንት አምዶች · ድምር · ማጠናቀቅ · ሁኔታ`)}</span>
            <div className="hx-export-actions">
              <button className="hx-btn hx-btn-primary" onClick={() => exportReport('xlsx', locale, { workbook: true, level: drillState.level, cluster: drillState.cluster, office: drillState.office })}>
                <FileSpreadsheet size={15} /> {lab('Excel Workbook', 'Excel Workbook')}
              </button>
              <button className="hx-btn hx-btn-ghost" onClick={() => exportReport('xlsx', locale)}>
                <FileSpreadsheet size={15} /> {lab('Excel Matrix', 'Excel ሰንጠረዥ')}
              </button>
              <button
                className="hx-btn hx-btn-ghost"
                onClick={() => {
                  setConfigFormat('docx')
                  setConfigOpen(true)
                }}
              >
                <FileText size={15} /> {lab('Configure Word (.docx)', 'Word (.docx) አዋቅር')}
              </button>
              <button
                className="hx-btn hx-btn-ghost"
                onClick={() => {
                  setConfigFormat('pptx')
                  setConfigOpen(true)
                }}
              >
                <Presentation size={15} /> {lab('Configure PPT (.pptx)', 'PPT (.pptx) አዋቅር')}
              </button>
              <button
                className="hx-btn hx-btn-ghost"
                onClick={() => {
                  setConfigFormat('pdf')
                  setConfigOpen(true)
                }}
              >
                <Printer size={15} /> {lab('Configure PDF', 'PDF አዋቅር')}
              </button>
              <button className="hx-btn hx-btn-ghost" onClick={() => exportReport('csv', locale)}>
                <Download size={15} /> {lab('CSV', 'CSV አውርድ')}
              </button>
            </div>
          </div>
        </article>

        <ReportConfigModal
          open={configOpen}
          locale={locale}
          initialFormat={configFormat}
          initialLevel={drillState.level}
          onClose={() => setConfigOpen(false)}
          onGenerate={({ format, level, sections, includeAi }) => {
            setConfigOpen(false)
            void exportReport(format, locale, {
              sections: sections.join(','),
              level,
              cluster: level !== 'overall' ? drillState.cluster : undefined,
              office: level === 'office' ? drillState.office : undefined,
              include_ai: includeAi,
            })
          }}
        />

        <ReportSettings
          locale={locale}
          thresholds={thresholds}
          canEdit={mayEditThresholds}
          saving={saveState.isLoading}
          onSave={handleSaveThresholds}
        />
      </div>
    </section>
  )
}
