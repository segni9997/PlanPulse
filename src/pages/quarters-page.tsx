'use client'

/**
 * Quarters & years.
 *
 * The screen answers three questions the workspace could only answer from a
 * shell: what ran before, what runs now, what comes next — and on what rules.
 *
 * Everything here is one setting away from behaving differently: the year opens
 * on an Ethiopian month and day, a year holds N quarters and the deadline is a
 * chosen hour. Reporting weeks are not a setting: they follow the months, week 1
 * opening on every month's first day.
 * Saving the rules changes what "Add quarter" writes next, without anybody
 * editing dates by hand.
 */

import { useEffect, useMemo, useState } from 'react'
import {
  CalendarCheck,
  CalendarPlus,
  CalendarRange,
  CheckCircle2,
  CircleDot,
  Clock,
  Info,
  Loader2,
  PlayCircle,
  RefreshCw,
  Save,
  Settings2,
  Sparkles,
} from 'lucide-react'

import { isAmharic, makeLab, weekMark } from '@/i18n'
import type { Locale } from '@/i18n'
import { formatCalendarDate } from '@/lib/ethiopian'
import {
  useActivateQuarterMutation,
  useCreateQuarterMutation,
  useOpenFiscalYearMutation,
  usePlanningCalendarQuery,
  usePlanningSettingsQuery,
  useSavePlanningSettingsMutation,
} from '@/api/hadaf-api'
import { useWorkspace } from '@/components/workspace-provider'
import { planningSettingsInputSchema } from '@/lib/schemas'
import type { CalendarQuarter, PlanningSettings } from '@/lib/schemas'

const FIELDS = [
  'year_start_month',
  'year_start_day',
  'quarters_per_year',
  'deadline_hour',
] as const

type Field = (typeof FIELDS)[number]
type Draft = Record<Field, string>

function draftOf(settings: PlanningSettings): Draft {
  return {
    year_start_month: String(settings.year_start_month),
    year_start_day: String(settings.year_start_day),
    quarters_per_year: String(settings.quarters_per_year),
    deadline_hour: String(settings.deadline_hour),
  }
}

function statePill(quarter: CalendarQuarter, locale: Locale) {
  const lab = makeLab(locale)
  if (quarter.is_active) {
    // The quarter in use is the one whose dates cover today; an “upcoming” one
    // only reaches this branch when somebody opened it early on purpose.
    return (
      <span className="hx-pill is-approved">
        <CircleDot size={12} />{' '}
        {quarter.state === 'upcoming' ? lab('Opened early', 'ቀድሞ ተከፍቷል') : lab('In use', 'በአገልግሎት')}
      </span>
    )
  }
  if (quarter.state === 'past') return <span className="hx-pill">{lab('Finished', 'ተጠናቋል')}</span>
  if (quarter.state === 'upcoming') return <span className="hx-pill is-pending">{lab('Upcoming', 'ይቀርባል')}</span>
  return <span className="hx-pill is-approved">{lab('Current', 'የአሁን')}</span>
}

export function QuartersPage({ locale }: { locale: Locale }) {
  const lab = makeLab(locale)
  const amharic = isAmharic(locale)
  const { notify, reload } = useWorkspace()

  const { data, isFetching, refetch } = usePlanningCalendarQuery()
  const { data: rules, isFetching: rulesFetching, refetch: refetchRules } = usePlanningSettingsQuery()
  const [createQuarter, createState] = useCreateQuarterMutation()
  const [activateQuarter, activateState] = useActivateQuarterMutation()
  const [openYear, openState] = useOpenFiscalYearMutation()
  const [saveSettings, saveState] = useSavePlanningSettingsMutation()

  const [activateOnCreate, setActivateOnCreate] = useState(true)
  const [draft, setDraft] = useState<Draft>(() =>
    draftOf({
      year_start_month: 1,
      year_start_day: 1,
      quarters_per_year: 4,
      deadline_hour: 23,
      updated_at: null,
    }),
  )

  const saved = rules?.settings
  // A save from another tab, or the first server read, rewrites the fields.
  useEffect(() => {
    if (saved) setDraft(draftOf(saved))
  }, [
    saved?.year_start_month,
    saved?.year_start_day,
    saved?.quarters_per_year,
    saved?.deadline_hour,
  ])

  const parsed = planningSettingsInputSchema.safeParse({
    year_start_month: Number.parseInt(draft.year_start_month, 10),
    year_start_day: Number.parseInt(draft.year_start_day, 10),
    quarters_per_year: Number.parseInt(draft.quarters_per_year, 10),
    deadline_hour: Number.parseInt(draft.deadline_hour, 10),
  })

  const dirty = Boolean(
    saved &&
      FIELDS.some((field) => Number.parseInt(draft[field], 10) !== saved[field]),
  )
  const canCreate = Boolean(data?.can.create)
  const canUpdate = Boolean(data?.can.update)
  const canActivate = Boolean(data?.can.activate)

  const years = data?.years ?? []
  const suggestion = data?.suggestion
  const nextYear = useMemo(() => (years[0]?.year ?? 0) + 1, [years])

  const monthName = (value: number) => {
    const month = rules?.months.find((item) => item.value === value)
    if (!month) return String(value)
    return amharic ? month.name_am || month.name : month.name
  }

  function setName(field: Field, value: string) {
    setDraft((current) => ({ ...current, [field]: value }))
  }

  async function saveRules() {
    if (!parsed.success) return
    try {
      await saveSettings(parsed.data).unwrap()
      refetch()
      refetchRules()
      notify(lab('The calendar rules were saved.', 'የካላንደሩ ደንቦች ተቀምጠዋል።'))
    } catch (cause) {
      const failure = cause as { data?: { detail?: string } }
      notify(failure?.data?.detail ?? lab('The rules could not be saved.', 'ደንቦቹ ሊቀመጡ አልቻሉም።'))
    }
  }

  async function addQuarter() {
    try {
      const result = await createQuarter({ activate: activateOnCreate && canActivate }).unwrap()
      await reload()
      refetch()
      notify(
        lab(
          `${result.quarter.label} added with ${result.quarter.weeks} weeks${result.quarter.is_active ? ' and opened for reporting' : ''}.`,
          `${result.quarter.label} ከ${result.quarter.weeks} ሳምንታት ጋር ተጨምሯል${result.quarter.is_active ? ' እና ለሪፖርት ተከፍቷል' : ''}።`,
        ),
      )
    } catch (cause) {
      const failure = cause as { data?: { detail?: string } }
      notify(failure?.data?.detail ?? lab('The quarter could not be added.', 'ሩብ ዓመቱ ሊጨመር አልቻለም።'))
    }
  }

  async function switchTo(quarter: CalendarQuarter) {
    try {
      await activateQuarter(quarter.id).unwrap()
      await reload()
      refetch()
      notify(
        lab(
          `The workspace now reports against ${quarter.label}.`,
          `የስራ ቦታው አሁን በ${quarter.label} ላይ ሪፖርት ያደርጋል።`,
        ),
      )
    } catch (cause) {
      const failure = cause as { data?: { detail?: string } }
      notify(failure?.data?.detail ?? lab('The quarter could not be opened.', 'ሩብ ዓመቱ ሊከፈት አልቻለም።'))
    }
  }

  async function openNextYear() {
    try {
      await openYear(years.length ? { year: nextYear } : {}).unwrap()
      refetch()
      notify(
        lab(`Fiscal year ${nextYear} is open. Add its quarters when you are ready.`, `የበጀት ዓመት ${nextYear} ተከፍቷል። ዝግጁ ሲሆኑ ሩብ ዓመቶቹን ይጨምሩ።`),
      )
    } catch (cause) {
      const failure = cause as { data?: { detail?: string } }
      notify(failure?.data?.detail ?? lab('The year could not be opened.', 'ዓመቱ ሊከፈት አልቻለም።'))
    }
  }

  return (
    <section className="hx-section">
      <div className="hx-section-head">
        <div>
          <div className="hx-eyebrow">
            {lab('Fiscal calendar · years, quarters, rules', 'የበጀት ካላንደር · ዓመታት፣ ሩብ ዓመታት፣ ደንቦች')}
          </div>
          <h1>{lab('Quarters & years', 'ሩብ ዓመታት እና ዓመታት')}</h1>
          <p>
            {lab(
              'Every fiscal year with its quarters. The one whose dates cover today is the one the workspace reports against — it changes by itself when the next quarter opens — and the quarter waiting to be added sits above.',
              'ሁሉም የበጀት ዓመት ከሩብ ዓመቶቹ ጋር። ቀናቱ ዛሬን የሚሸፍነው ሩብ ዓመት የስራ ቦታው የሚመርኩበት ነው፤ ቀጣዩ ሩብ ዓመት ሲከፈት በራሱ ይቀየራል። ሊጨመር የሚጠበቀው ከላይ ይታያል።',
            )}
          </p>
        </div>
        <div className="hx-head-actions">
          {data?.today && (
            <span className="hx-pill">
              <CalendarRange size={13} /> {lab('Today', 'ዛሬ')} · {formatCalendarDate(data.today, locale)}
            </span>
          )}
          <button className="hx-btn hx-btn-ghost" onClick={() => void refetch()} disabled={isFetching}>
            <RefreshCw size={15} className={isFetching ? 'hx-spin' : undefined} /> {lab('Refresh', 'አድስ')}
          </button>
        </div>
      </div>

      {/* ---- The rules that shape a year, a quarter and a week ------------- */}
      <article className="hx-panel hx-settings-panel">
        <header className="hx-panel-head">
          <div>
            <h2 className="hx-panel-title">
              <Settings2 size={16} /> {lab('Calendar rules', 'የካላንደር ደንቦች')}
            </h2>
            <p>
              {lab(
                'Where the year opens, how many quarters it holds, the hour offices must have submitted by — and the fixed rule that cuts every month into four weeks.',
                'ዓመቱ የሚከፈትበት፣ ስንት ሩብ ዓመት እንደሚይዝ፣ ጽ/ቤቶች ማስረከብ ያለባቸው ሰዓት — እና እያንዳንዱን ወር ወደ አራት ሳምንታት የሚከፍለው ቋሚ ደንብ።',
              )}
            </p>
          </div>
          <span className="hx-pill">
            <Sparkles size={13} />{' '}
            {lab(
              `${monthName(Number.parseInt(draft.year_start_month, 10))} ${draft.year_start_day} · ${draft.quarters_per_year} quarters`,
              `${monthName(Number.parseInt(draft.year_start_month, 10))} ${draft.year_start_day} · ${draft.quarters_per_year} ሩብ ዓመታት`,
            )}
          </span>
        </header>

        {rules ? (
          <>
            <div className="hx-q-rules">
              <label className="hx-q-rule">
                <span>{lab('Year opens in', 'ዓመቱ የሚከፈትበት ወር')}</span>
                <select
                  value={draft.year_start_month}
                  disabled={!canUpdate || rulesFetching}
                  onChange={(event) => setName('year_start_month', event.target.value)}
                  aria-label={lab('Fiscal year opening month', 'የበጀት ዓመት መክፈቻ ወር')}
                >
                  {rules.months.map((month) => (
                    <option key={month.value} value={month.value}>
                      {amharic ? month.name_am || month.name : month.name}
                    </option>
                  ))}
                </select>
                <small>{lab('Ethiopian calendar month.', 'የኢትዮጵያ ዘመን አቆጣጠር ወር።')}</small>
              </label>

              <label className="hx-q-rule">
                <span>{lab('Opening day', 'የመክፈቻ ቀን')}</span>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={draft.year_start_day}
                  disabled={!canUpdate}
                  onChange={(event) => setName('year_start_day', event.target.value)}
                  aria-label={lab('Fiscal year opening day', 'የበጀት ዓመት መክፈቻ ቀን')}
                />
                <small>{lab('Day of that month, 1 to 30.', 'የዚያ ወር ቀን፣ ከ1 እስከ 30።')}</small>
              </label>

              <label className="hx-q-rule">
                <span>{lab('Quarters per year', 'በዓመት ሩብ ዓመታት')}</span>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={draft.quarters_per_year}
                  disabled={!canUpdate}
                  onChange={(event) => setName('quarters_per_year', event.target.value)}
                  aria-label={lab('Quarters per fiscal year', 'በበጀት ዓመት ሩብ ዓመታት')}
                />
                <small>{lab('Four is the usual split; a plan can run 1 to 6.', 'አራት የተለመደ ክፍፍል ነው፤ እቅድ ከ1 እስከ 6 ሊሆን ይችላል።')}</small>
              </label>

              <div className="hx-q-rule is-fixed">
                <span>{lab('Weeks follow the months', 'ሳምንታት ወራቱን ይከተላሉ')}</span>
                <b className="hx-q-rule-value">1–7 · 8–14 · 15–21 · 22–30</b>
                <small>
                  {lab(
                    'Week 1 of every month opens on its first day, so a quarter that opens on Hamle 1 starts its first week on Hamle 1.',
                    'የየወሩ ሳምንት 1 በወሩ የመጀመሪያ ቀን ይከፈታል፤ ሃምሌ 1 ቀን የሚከፈት ሩብ ዓመት የመጀመሪያ ሳምንቱን በሃምሌ 1 ይጀምራል።',
                  )}
                </small>
              </div>

              <label className="hx-q-rule">
                <span>{lab('Weekly deadline', 'ሳምንታዊ የመጨረሻ ጊዜ')}</span>
                <select
                  value={draft.deadline_hour}
                  disabled={!canUpdate}
                  onChange={(event) => setName('deadline_hour', event.target.value)}
                  aria-label={lab('Hour the weekly deadline falls on', 'ሳምንታዊው የመጨረሻ ጊዜ የሚወድቅበት ሰዓት')}
                >
                  {Array.from({ length: 24 }, (_unused, hour) => (
                    <option key={hour} value={hour}>
                      {lab(`End of ${hour}:59`, `እስከ ${hour}:59 መጨረሻ`)}
                    </option>
                  ))}
                </select>
                <small>
                  {lab(
                    'The hour a week closes for submission on its last day.',
                    'ሳምንት በመጨረሻው ቀን ለማስረከብ የሚዘጋበት ሰዓት።',
                  )}
                </small>
              </label>
            </div>

            {!parsed.success && (
              <p className="hx-error">
                {lab(
                  'The month runs 1–12, the day 1–30, quarters 1–6 and the hour 0–23.',
                  'ወሩ 1–12፣ ቀኑ 1–30፣ ሩብ ዓመታት 1–6፣ ሰዓቱ 0–23 ነው።',
                )}
              </p>
            )}

            <div className="hx-threshold-foot">
              <p>
                {canUpdate
                  ? lab(
                      'One rule book for the whole workspace. Saved rules decide the quarter you add next.',
                      'ለመላው የስራ ቦታ አንድ የደንብ መጽሐፍ። የተቀመጡት ደንቦች በሚቀጥለው የሚጨምሩትን ሩብ ዓመት ይወስናሉ።',
                    )
                  : lab(
                      'Reading only: changing these rules needs the update capability on the planning calendar.',
                      'ማንበብ ብቻ፦ እነዚህን ደንቦች ለመቀየር በእቅድ ካላንደር ላይ የማሻሻያ ችሎታ ያስፈልጋል።',
                    )}
              </p>
              <button
                className="hx-btn hx-btn-primary"
                type="button"
                onClick={() => void saveRules()}
                disabled={!canUpdate || !dirty || !parsed.success || saveState.isLoading}
              >
                {saveState.isLoading ? <Loader2 size={15} className="hx-spin" /> : <Save size={15} />}{' '}
                {lab('Save rules', 'ደንቦቹን አስቀምጥ')}
              </button>
            </div>
          </>
        ) : (
          <div className="hx-loading">
            <Loader2 size={18} className="hx-spin" />
            <span>{lab('Loading the rules…', 'ደንቦቹ በመጫን ላይ…')}</span>
          </div>
        )}
      </article>

      {/* ---- What comes next ---------------------------------------------- */}
      <article className="hx-panel">
        <header className="hx-panel-head">
          <div>
            <h2 className="hx-panel-title">
              <CalendarPlus size={16} /> {lab('Next quarter', 'የሚቀጥለው ሩብ ዓመት')}
            </h2>
            <p>
              {lab(
                'Written from the saved rules: the month after the last quarter’s final month, and the weeks per quarter you chose.',
                'ከተቀመጡት ደንቦች የተዘጋጀ፦ ካለፈው ሩብ ዓመት የመጨረሻ ወር በኋላ የሚመጣው ወርና የመረጡት የሳምንታት ቁጥር።',
              )}
            </p>
          </div>
          {suggestion && (
            <span className="hx-pill">
              <CalendarCheck size={13} /> {lab(`Q${suggestion.sequence}`, `ሩብ ${suggestion.sequence}`)} ·{' '}
              {suggestion.year}
            </span>
          )}
        </header>

        {suggestion && (
          <div className="hx-q-suggest">
            <div className="hx-q-suggest-main">
              <b>
                {lab(
                  `Quarter ${suggestion.sequence} of fiscal year ${suggestion.year}`,
                  `የበጀት ዓመት ${suggestion.year} ሩብ ዓመት ${suggestion.sequence}`,
                )}
              </b>
              <span>
                {formatCalendarDate(suggestion.start, locale)} → {formatCalendarDate(suggestion.end, locale)} ·{' '}
                {lab(`${suggestion.weeks} weeks`, `${suggestion.weeks} ሳምንታት`)}
              </span>
              <small>{suggestion.months.join(' · ')}</small>
            </div>
            <div className="hx-q-suggest-actions">
              {canActivate && (
                <label className="hx-q-toggle">
                  <input
                    type="checkbox"
                    checked={activateOnCreate}
                    onChange={(event) => setActivateOnCreate(event.target.checked)}
                  />
                  {lab('Switch the workspace to it', 'የስራ ቦታውን ወደሱ ቀይር')}
                </label>
              )}
              <button
                className="hx-btn hx-btn-primary"
                type="button"
                onClick={() => void addQuarter()}
                disabled={!canCreate || createState.isLoading}
              >
                {createState.isLoading ? <Loader2 size={15} className="hx-spin" /> : <CalendarPlus size={15} />}{' '}
                {lab('Add this quarter', 'ይህን ሩብ ዓመት ጨምር')}
              </button>
            </div>
          </div>
        )}

        {!canCreate && (
          <div className="hx-note-strip">
            <Info size={14} />
            {lab(
              'You can follow the calendar. Adding a quarter needs the create capability on the planning calendar.',
              'ካላንደሩን መከታተል ይችላሉ። ሩብ ዓመት ለመጨመር በእቅድ ካላንደር ላይ የመፍጠር ችሎታ ያስፈልጋል።',
            )}
          </div>
        )}
      </article>

      {/* ---- Years, newest first ------------------------------------------ */}
      {years.length === 0 && (
        <div className="hx-empty-card">
          <CalendarRange size={22} />
          <h2>{lab('No fiscal year yet', 'እስካሁን ምንም የበጀት ዓመት የለም')}</h2>
          <p>
            {lab(
              'Add the first quarter and its fiscal year is written with it, dated by the rules above.',
              'የመጀመሪያውን ሩብ ዓመት ይጨምሩ፤ የበጀት ዓመቱም ከሱ ጋር በላይ ባሉት ደንቦች ተቀንሶ ይፃፋል።',
            )}
          </p>
        </div>
      )}

      {years.map((year) => (
        <article key={year.id} className="hx-panel">
          <header className="hx-q-year-head">
            <h2>
              <CalendarRange size={16} /> {year.label}
            </h2>
            <p>
              {formatCalendarDate(year.start_date, locale)} → {formatCalendarDate(year.end_date, locale)}
            </p>
            <div className="hx-q-year-actions">
              {year.is_active ? (
                <span className="hx-pill is-approved">
                  <CheckCircle2 size={12} /> {lab('Active year', 'ንቁ ዓመት')}
                </span>
              ) : year.state === 'upcoming' ? (
                <span className="hx-pill is-pending">{lab('Upcoming', 'ይቀርባል')}</span>
              ) : (
                <span className="hx-pill">{lab('Closed', 'ተዘግቷል')}</span>
              )}
            </div>
          </header>

          <div className="hx-q-table">
            <div className="hx-q-row hx-q-head" role="row">
              <span role="columnheader">{lab('Quarter', 'ሩብ ዓመት')}</span>
              <span role="columnheader">{lab('Starts', 'ይጀምራል')}</span>
              <span role="columnheader">{lab('Ends', 'ያልቃል')}</span>
              <span role="columnheader">{lab('Weeks', 'ሳምንታት')}</span>
              <span role="columnheader">{lab('State', 'ሁኔታ')}</span>
              <span role="columnheader" aria-label={lab('Actions', 'ተግባራት')} />
            </div>

            {year.quarters.length === 0 && (
              <div className="hx-q-empty">
                {lab(
                  'No quarter in this year yet. Add the next one above and it lands here.',
                  'በዚህ ዓመት እስካሁን ሩብ ዓመት የለም። በላይ የሚቀጥለውን ይጨምሩ፤ እዚህ ይመዘገባል።',
                )}
              </div>
            )}

            {year.quarters.map((quarter) => (
              <div key={quarter.id} className={`hx-q-row ${quarter.is_active ? 'is-active' : ''}`} role="row">
                <span role="cell" className="hx-q-name">
                  <b>
                    Q{quarter.sequence} · {quarter.label}
                  </b>
                  <small>
                    {quarter.months.map((month) => (amharic ? month.name_am || month.name : month.name)).join(' · ')}
                  </small>
                </span>
                <span role="cell">{formatCalendarDate(quarter.start_date, locale)}</span>
                <span role="cell">{formatCalendarDate(quarter.end_date, locale)}</span>
                <span role="cell">
                  {quarter.weeks}
                  {quarter.state === 'current' && <small> · {weekMark(locale, quarter.current_week)}</small>}
                </span>
                <span role="cell" className="hx-q-state">
                  {statePill(quarter, locale)}
                </span>
                <span role="cell" className="hx-q-actions">
                  {/* A finished quarter is read from the weekly grid, never opened: the
                      dashboard follows the dates. */}
                  {!quarter.is_active && canActivate && quarter.state !== 'past' && (
                    <button
                      className="hx-btn hx-btn-tiny hx-btn-outline"
                      type="button"
                      onClick={() => void switchTo(quarter)}
                      disabled={activateState.isLoading}
                      title={
                        quarter.state === 'upcoming'
                          ? lab(
                              'Start reporting on this quarter before its first week opens; the calendar takes over again when it ends',
                              'የመጀመሪያ ሳምንቱ ከመከፈቱ በፊት በዚህ ሩብ ዓመት ላይ ሪፖርት ይጀምሩ፤ ሲያልቅ ካላንደሩ እንደገና ይረከበዋል',
                            )
                          : lab(
                              'Return the dashboard to this quarter, which covers today',
                              'ዳሽቦርዱን ዛሬን ወደሚሸፍነው ወደዚህ ሩብ ዓመት መልስ',
                            )
                      }
                    >
                      {activateState.isLoading ? (
                        <Loader2 size={13} className="hx-spin" />
                      ) : (
                        <PlayCircle size={13} />
                      )}
                      {quarter.state === 'upcoming'
                        ? lab('Open early', 'ቀድሞ ክፈት')
                        : lab('Report on this', 'በዚህ ላይ ሪፖርት አድርግ')}
                    </button>
                  )}
                  {quarter.is_active && (
                    <span className="hx-pill">
                      <Clock size={12} /> {lab('Deadline', 'የመጨረሻ ጊዜ')} {draft.deadline_hour}:59
                    </span>
                  )}
                </span>
              </div>
            ))}
          </div>
        </article>
      ))}

      <div className="hx-head-actions">
        <button
          className="hx-btn hx-btn-ghost"
          type="button"
          onClick={() => void openNextYear()}
          disabled={!canCreate || openState.isLoading}
        >
          {openState.isLoading ? <Loader2 size={15} className="hx-spin" /> : <CalendarPlus size={15} />}{' '}
          {years.length
            ? lab(`Open fiscal year ${nextYear}`, `የበጀት ዓመት ${nextYear} ክፈት`)
            : lab('Open the first fiscal year', 'የመጀመሪያውን የበጀት ዓመት ክፈት')}
        </button>
      </div>

      <div className="hx-footnote">
        <Info size={14} />
        {lab(
          'The workspace follows the calendar: the quarter whose dates cover today is the one everybody reports against, and nothing has to be switched when a quarter ends. Weeks follow the months — week 1 opens on the first day of every month (1–7, 8–14, 15–21, 22–30) — so the week shown is the one whose dates hold today. “Open early” only pins a quarter that has not started yet; the pin releases when that quarter ends.',
          'የስራ ቦታው ካላንደሩን ይከተላል፦ ቀናቱ ዛሬን የሚሸፍነው ሩብ ዓመት ሁሉም የሚመርኩበት ነው፤ ሩብ ዓመት ሲያልቅ ምንም መቀየር አያስፈልግም። ሳምንታት ወራቱን ይከተላሉ — ሳምንት 1 በየወሩ የመጀመሪያ ቀን ይከፈታል (1–7፣ 8–14፣ 15–21፣ 22–30) — ስለዚህ የሚታየው ሳምንት ቀናቱ ዛሬን የሚይዘው ነው። “ቀድሞ ክፈት” የሚለው ያልተጀመረ ሩብ ዓመት ብቻ ይሰካል፤ ያ ሩብ ዓመት ሲያልቅ ስካሙ ይለቀቃል።',
        )}
      </div>
    </section>
  )
}
