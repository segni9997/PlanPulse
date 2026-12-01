'use client'

/**
 * The reporting calendar.
 *
 * This is the one screen that moves the quarter: opening dates, closing dates,
 * the weekly deadline and the early close/lock switches. Everything is stored
 * on the `Week` row, so the execution grid, the deadline banners and the
 * approval queue all follow immediately after a save.
 */

import { localizedText, makeLab, translate, weekMark } from '@/i18n'
import type { Locale } from '@/i18n'
import { formatCalendarDate, formatCalendarDateTime, usesEthiopianCalendar } from '@/lib/ethiopian'
import { CalendarDateField } from '@/components/ui/calendar-date-field'
import { useMemo, useState } from 'react'
import {
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  Info,
  Lock,
  LockOpen,
  Loader2,
  PencilLine,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useListWeeksQuery, useUpdateWeekMutation } from '@/api/hadaf-api'
import { useWorkspace } from '@/components/workspace-provider'
import type { WeekAdmin, WeekPatch } from '@/lib/types'


interface Draft {
  starts_on: string
  ends_on: string
  deadline: string
}

/** The server sends an aware ISO timestamp; `datetime-local` wants local text. */
function toLocalInput(value: string | null): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function deadlineText(value: string | null, locale: Locale): string {
  return formatCalendarDateTime(value, locale)
}

function statePill(week: WeekAdmin, locale: Locale) {
  if (week.is_locked) {
    return <span className="hx-pill is-returned">{translate(locale, 'Locked', 'ተቆልፏል')}</span>
  }
  if (week.state === 'open') {
    return <span className="hx-pill is-approved">{translate(locale, 'Open now', 'ክፍት')}</span>
  }
  if (week.state === 'upcoming') {
    return <span className="hx-pill is-pending">{translate(locale, 'Upcoming', 'ይቀርባል')}</span>
  }
  return <span className="hx-pill">{translate(locale, 'Closed', 'ተዘግቷል')}</span>
}

export function CalendarView({ locale }: { locale: Locale }) {
  const lab = makeLab(locale)
  const { bootstrap, notify, reload } = useWorkspace()
  const { data, isFetching, refetch } = useListWeeksQuery()
  const [updateWeek] = useUpdateWeekMutation()

  const [editingId, setEditingId] = useState<number | null>(null)
  const [draft, setDraft] = useState<Draft>({ starts_on: '', ends_on: '', deadline: '' })
  const [busyId, setBusyId] = useState<number | null>(null)

  /** `Week 3` spelled out — for sentences, where `W3` would read as a token. */
  const weekName = (sequence: number) => `${lab('Week', 'ሳምንት')} ${sequence}`

  /** The week row only carries the month name; the copy lives on the month. */
  const monthLabel = (week: WeekAdmin) => {
    const month = bootstrap?.months.find((item) => item.id === week.month_id)
    return month ? localizedText(month.translations, 'name', locale, week.month, month.name_am) : week.month
  }

  const weeks = data?.weeks ?? []
  const canManage = Boolean(data?.can_manage)
  const today = data?.today ?? ''

  const focus = useMemo(() => weeks.find((week) => week.state === 'open'), [weeks])
  const written = useMemo(() => weeks.reduce((sum, week) => sum + week.actual_count, 0), [weeks])

  function startEdit(week: WeekAdmin) {
    setEditingId(week.id)
    setDraft({ starts_on: week.starts_on.slice(0, 10), ends_on: week.ends_on.slice(0, 10), deadline: toLocalInput(week.deadline) })
  }

  async function save(week: WeekAdmin) {
    if (draft.ends_on && draft.starts_on && draft.ends_on < draft.starts_on) {
      notify(lab('The closing date cannot be before the opening date.', 'የመዝጊያው ቀን ከመክፈቻው ቀን ማነስ አይችልም።'))
      return
    }
    // Send only what changed. Resending identical dates would make the API
    // treat an untouched week as a date change and undo a close or a lock.
    const patch: WeekPatch = {}
    if (draft.starts_on && draft.starts_on !== week.starts_on.slice(0, 10)) {
      patch.starts_on = draft.starts_on
    }
    if (draft.ends_on && draft.ends_on !== week.ends_on.slice(0, 10)) {
      patch.ends_on = draft.ends_on
    }
    const nextDeadline = draft.deadline ? new Date(draft.deadline).getTime() : null
    const currentDeadline = week.deadline ? new Date(week.deadline).getTime() : null
    const deadlineMoved =
      nextDeadline !== currentDeadline &&
      (nextDeadline === null || currentDeadline === null || Math.abs(nextDeadline - currentDeadline) > 60_000)
    if (deadlineMoved) {
      patch.deadline = nextDeadline === null ? null : new Date(nextDeadline).toISOString()
    }
    if (!Object.keys(patch).length) {
      setEditingId(null)
      notify(lab('Nothing changed.', 'ምንም አልተቀየረም።'))
      return
    }
    setBusyId(week.id)
    try {
      await updateWeek({ id: week.id, patch }).unwrap()
      await reload()
      refetch()
      notify(`${weekName(week.sequence)} · ${lab('updated', 'ተዘምኗል')}`)
      setEditingId(null)
    } catch (cause) {
      const message = cause as { data?: { detail?: string } }
      notify(message?.data?.detail ?? lab('The week could not be saved.', 'ሳምንቱ ሊቀመጥ አልቻለም።'))
    } finally {
      setBusyId(null)
    }
  }

  async function flip(week: WeekAdmin, field: 'is_closed' | 'is_locked') {
    setBusyId(week.id)
    try {
      const nextValue = field === 'is_closed' ? week.state !== 'closed' : !week.is_locked
      await updateWeek({ id: week.id, patch: { [field]: nextValue } as WeekPatch }).unwrap()
      await reload()
      refetch()
      const closing = nextValue
      notify(
        field === 'is_closed'
          ? closing
            ? `${weekName(week.sequence)} · ${lab('closed', 'ተዘግቷል')}`
            : week.state === 'upcoming'
              ? `${weekName(week.sequence)} · ${lab('opened early for input', 'ቀደም ብሎ ለግቤት ተከፍቷል')}`
              : `${weekName(week.sequence)} · ${lab('reopened for input', 'ለግቤት እንደገና ተከፍቷል')}`
          : closing
            ? `${weekName(week.sequence)} · ${lab('locked', 'ተቆልፏል')} · ${lab('Nobody can edit it now.', 'ማንም ማስተካከል አይችልም።')}`
            : `${weekName(week.sequence)} · ${lab('unlocked', 'ተከፍቷል')}`,
      )
    } catch (cause) {
      const message = cause as { data?: { detail?: string } }
      notify(message?.data?.detail ?? lab('That change was rejected.', 'ይህ ለውጥ ተከልክሏል።'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="hx-section">
      <div className="hx-section-head">
        <div>
          <div className="hx-eyebrow">
            {lab('Reporting calendar · opens, closes, locks', 'የሪፖርት ካላንደር · መክፈቻ፣ መዝጊያ፣ መቆለፊያ')}
          </div>
          <h1>{lab('Reporting weeks', 'የሪፖርት ሳምንታት')}</h1>
          <p>
            {lab(
              'Every week of the cycle with the date it opens, the date it closes and the deadline the offices work to.',
              'በዑደቱ ውስጥ ያሉ ሁሉም ሳምንታት ከመክፈቻ፣ ከመዝጊያና ጽ/ቤቶች ከሚሰሩበት የመጨረሻ ጊዜ ጋር።',
            )}
          </p>
        </div>
        <div className="hx-head-actions">
          {today && (
            <span className="hx-pill">
              <CalendarDays size={13} /> {lab('Today', 'ዛሬ')} · {formatCalendarDate(today, locale, { weekday: true })}
            </span>
          )}
          <button className="hx-btn hx-btn-ghost" onClick={() => void refetch()} disabled={isFetching}>
            <RefreshCw size={15} className={isFetching ? 'hx-spin' : undefined} /> {lab('Refresh', 'አድስ')}
          </button>
        </div>
      </div>

      <div className="hx-cal-rules">
        <article>
          <span className="hx-kpi-icon is-teal">
            <CalendarCheck size={17} />
          </span>
          <div>
            <strong>{lab('Opening date', 'የመክፈቻ ቀን')}</strong>
            <p>
              {lab(
                'Before this day the week is upcoming: cells are visible but nobody can type in them.',
                'ከዚህ ቀን በፊት ሳምንቱ ይቀርባል፦ ሴሎቹ ይታያሉ ግን ማንም ሊጽፍ አይችልም።',
              )}
            </p>
          </div>
        </article>
        <article>
          <span className="hx-kpi-icon is-amber">
            <CalendarClock size={17} />
          </span>
          <div>
            <strong>{lab('Closing date and deadline', 'የመዝጊያ ቀንና የመጨረሻ ጊዜ')}</strong>
            <p>
              {lab(
                'Entries are accepted until the closing date. The deadline is the hour offices should have submitted by.',
                'ምዝገባ እስከ መዝጊያው ቀን ይቀበላል። የመጨረሻ ጊዜው ጽ/ቤቶች ማስረከብ ያለባቸው ሰዓት ነው።',
              )}
            </p>
          </div>
        </article>
        <article>
          <span className="hx-kpi-icon is-rose">
            <Lock size={17} />
          </span>
          <div>
            <strong>{lab('Close and lock', 'መዝጋትና መቆለፍ')}</strong>
            <p>
              {lab(
                'Closing stops the day after the range. Locking stops everyone immediately, including roles allowed to edit past weeks.',
                'መዝጋት ከቀን ክልሉ በኋላ ያቆማል። መቆለፍ ያለፉትን ሳምንታት ማስተካከል የተፈቀደላቸውን ጨምሮ ሁሉንም ወዲያውኑ ያቆማል።',
              )}
            </p>
          </div>
        </article>
      </div>

      <article className="hx-panel">
        <header className="hx-panel-head">
          <div>
            <h2>{data?.quarter.label ?? lab('Current cycle', 'የአሁኑ ዑደት')}</h2>
            <p>
              {weeks.length} {lab('weeks', 'ሳምንታት')} · {written} {lab('weekly entries recorded', 'ሳምንታዊ ምዝገባዎች')}
            </p>
          </div>
          {focus && (
            <span className="hx-pill is-approved">
              <CalendarCheck size={13} /> {lab('Open now', 'አሁን ክፍት')} · {weekMark(locale, focus.sequence)}
            </span>
          )}
        </header>

        {!canManage && (
          <div className="hx-note-strip">
            <Info size={14} />
            {lab(
              'You can read the calendar. Changing dates needs the “Lock” capability on the plan, or “Edit past weeks” on weekly actuals.',
              'ካላንደሩን ማንበብ ይችላሉ። ቀኖችን ለመቀየር በዕቅዱ ላይ “መቆለፍ” ወይም በሳምንታዊ ምዝገባ ላይ “ያለፉትን ሳምንታት ማስተካከል” ያስፈልጋል።',
            )}
          </div>
        )}

        <div className="hx-cal-table" role="table">
          <div className="hx-cal-row hx-cal-head" role="row">
            <span role="columnheader">{lab('Week', 'ሳምንት')}</span>
            <span role="columnheader">{lab('Opens', 'መክፈቻ')}</span>
            <span role="columnheader">{lab('Closes', 'መዝጊያ')}</span>
            <span role="columnheader">{lab('Deadline', 'የመጨረሻ ጊዜ')}</span>
            <span role="columnheader">{lab('State', 'ሁኔታ')}</span>
            <span role="columnheader">{lab('Entries', 'ምዝገባዎች')}</span>
            <span role="columnheader" aria-label={lab('Actions', 'ተግባራት')} />
          </div>

          {weeks.map((week) => {
            const editing = editingId === week.id
            const busy = busyId === week.id
            return (
              <div key={week.id} className={`hx-cal-row ${editing ? 'is-editing' : ''}`} role="row">
                <span role="cell" className="hx-cal-week">
                  <b>{weekMark(locale, week.sequence)}</b>
                  <small>
                    {monthLabel(week)} · {lab('week', 'ሳምንት')} {week.month_week}
                  </small>
                </span>
                {editing ? (
                  <>
                    <span role="cell">
                      <CalendarDateField
                        value={draft.starts_on}
                        onChange={(next) => setDraft((current) => ({ ...current, starts_on: next }))}
                        locale={locale}
                        ariaLabel={lab('Opening date', 'የመክፈቻ ቀን')}
                      />
                    </span>
                    <span role="cell">
                      <CalendarDateField
                        value={draft.ends_on}
                        onChange={(next) => setDraft((current) => ({ ...current, ends_on: next }))}
                        locale={locale}
                        ariaLabel={lab('Closing date', 'የመዝጊያ ቀን')}
                      />
                    </span>
                    <span role="cell">
                      <CalendarDateField
                        value={draft.deadline}
                        onChange={(next) => setDraft((current) => ({ ...current, deadline: next }))}
                        locale={locale}
                        mode="datetime"
                        ariaLabel={lab('Deadline', 'የመጨረሻ ጊዜ')}
                      />
                    </span>
                  </>
                ) : (
                  <>
                    <span role="cell">{formatCalendarDate(week.starts_on, locale)}</span>
                    <span role="cell">{formatCalendarDate(week.ends_on, locale)}</span>
                    <span role="cell">{deadlineText(week.deadline, locale)}</span>
                  </>
                )}
                <span role="cell">{statePill(week, locale)}</span>
                <span role="cell" className="hx-cal-count">
                  {week.actual_count}
                </span>
                <span role="cell" className="hx-cal-actions">
                  {editing ? (
                    <>
                      <button className="hx-btn hx-btn-primary hx-btn-tiny" onClick={() => void save(week)} disabled={busy}>
                        {busy ? <Loader2 size={13} className="hx-spin" /> : <ShieldCheck size={13} />} {lab('Save', 'አስቀምጥ')}
                      </button>
                      <button className="hx-btn hx-btn-ghost hx-btn-tiny" onClick={() => setEditingId(null)} disabled={busy}>
                        <X size={13} /> {lab('Cancel', 'ሰርዝ')}
                      </button>
                    </>
                  ) : (
                    canManage && (
                      <>
                        <button className="hx-btn hx-btn-ghost hx-btn-tiny" onClick={() => startEdit(week)} disabled={busy}>
                          <PencilLine size={13} /> {lab('Dates', 'ቀኖች')}
                        </button>
                        {!week.is_locked && (
                          <button
                            className={`hx-btn hx-btn-tiny ${week.state === 'open' ? 'hx-btn-outline' : 'hx-btn-ghost'}`}
                            onClick={() => void flip(week, 'is_closed')}
                            disabled={busy}
                            title={
                              week.state === 'open'
                                ? lab('Close this week early', 'ይህን ሳምንት ቀደም ብሎ ዝጋ')
                                : week.state === 'upcoming'
                                  ? lab('Open this week early', 'ይህን ሳምንት ቀደም ብሎ ክፈት')
                                  : lab('Reopen this week for input', 'ይህን ሳምንት ለግቤት እንደገና ክፈት')
                            }
                          >
                            {week.state === 'open' ? <CalendarClock size={13} /> : <CalendarCheck size={13} />}
                            {week.state === 'open'
                              ? lab('Close', 'ዝጋ')
                              : week.state === 'upcoming'
                                ? lab('Open early', 'ቀደም ብሎ ክፈት')
                                : lab('Reopen', 'እንደገና ክፈት')}
                          </button>
                        )}
                        <button
                          className={`hx-btn hx-btn-tiny ${week.is_locked ? 'hx-btn-outline' : 'hx-btn-ghost'}`}
                          onClick={() => void flip(week, 'is_locked')}
                          disabled={busy}
                          title={lab('Lock stops every role', 'መቆለፍ ሁሉንም ሚናዎች ያቆማል')}
                        >
                          {week.is_locked ? <LockOpen size={13} /> : <Lock size={13} />}
                          {week.is_locked ? lab('Unlock', 'ክፈት') : lab('Lock', 'ቆልፍ')}
                        </button>
                      </>
                    )
                  )}
                </span>
              </div>
            )
          })}
        </div>
      </article>

      <div className="hx-footnote">
        <ShieldCheck size={14} />
        {lab(
          'Changes are audited as a week lock event with the old and new dates. Extend a closing date to reopen a week that already passed.',
          'ለውጦች እንደ ሳምንት መቆለፍ ክስተት ከቀድሞና ከአዲስ ቀኖች ጋር ይመዘገባሉ። ያለፈን ሳምንት ለመክፈት የመዝጊያ ቀኑን ያራዝሙ።',
        )}
      </div>

      {usesEthiopianCalendar(locale) && (
        <div className="hx-footnote">
          <CalendarDays size={14} />
          {lab(
            'Dates follow the Ethiopian calendar (ዓ.ም). A week is edited as year-month-day in ዓ.ም, and the Gregorian date it maps to appears underneath.',
            'ቀኖች በኢትዮጵያ ዘመን አቆጣጠር (ዓ.ም) ይታያሉ። ሳምንት ሲያርትዑ ዓመት-ወር-ቀን በዓ.ም ያስገቡ፤ የሚመጣው የግሪጎሪያን ቀን ከታች ይታያል።',
          )}
        </div>
      )}
    </section>
  )
}
