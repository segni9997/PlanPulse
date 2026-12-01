'use client'

/**
 * Audit log.
 *
 * One screen answers three questions: what happened, who did it and from where.
 * Sessions, structure edits, plan changes, weekly writes and approval decisions
 * all land here through the same audit funnel on the server.
 */

import { makeLab } from '@/i18n'
import type { Locale } from '@/i18n'
import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  ChevronDown,
  CircleHelp,
  Filter,
  Globe,
  KeyRound,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { Pagination } from '@/components/ui/pagination'
import { useListAuditQuery } from '@/api/hadaf-api'
import type { AuditEntry } from '@/lib/types'
import {
  ACTION_TONE,
  FILTER_GROUPS,
  RESOURCE_LABEL,
  dayLabel,
  describe,
  iconFor,
  relative,
  text,
} from '@/components/audit/audit-constants'
import { AuditDetail, diffRows } from '@/components/audit/audit-detail'
import { AuditGlossary } from '@/components/audit/audit-glossary'

export function AuditView({ locale }: { locale: Locale }) {
  const lab = makeLab(locale)

  const [group, setGroup] = useState('ALL')
  const [resource, setResource] = useState('ALL')
  const [actor, setActor] = useState('ALL')
  const [days, setDays] = useState(0)
  const [search, setSearch] = useState('')
  const [offset, setOffset] = useState(0)
  const [open, setOpen] = useState<number | null>(null)

  // Debounce the free-text filter; every other filter is a click away.
  const [needle, setNeedle] = useState('')
  useEffect(() => {
    const timer = window.setTimeout(() => setNeedle(search.trim()), search ? 260 : 0)
    return () => window.clearTimeout(timer)
  }, [search])

  // A new filter means a new result set: paging always restarts at the top.
  useEffect(() => {
    setOffset(0)
    setOpen(null)
  }, [group, resource, actor, days, needle])

  const { data, isFetching: loading, refetch } = useListAuditQuery({
    action: group === 'ALL' ? undefined : group,
    resource: resource === 'ALL' ? undefined : resource,
    actor: actor === 'ALL' ? undefined : actor,
    days: days || undefined,
    search: needle || undefined,
    limit: 25,
    offset,
  })

  const entries = data?.results ?? []
  const summary = data?.summary

  const failed = useMemo(
    () => summary?.by_action.find((item) => item.action === 'LOGIN_FAILED')?.count ?? 0,
    [summary],
  )
  const busiest = useMemo(() => {
    const order = ['CREATE', 'UPDATE', 'DELETE', 'APPROVE', 'REJECT']
    const list = summary?.by_action ?? []
    return order
      .map((action) => ({ action, count: list.find((item) => item.action === action)?.count ?? 0 }))
      .filter((item) => item.count > 0)
  }, [summary])
  const busiestMax = Math.max(1, ...busiest.map((item) => item.count))

  const grouped = useMemo(() => {
    const buckets: { label: string; items: AuditEntry[] }[] = []
    entries.forEach((entry) => {
      const label = dayLabel(entry.created_at, locale)
      const bucket = buckets[buckets.length - 1]
      if (bucket && bucket.label === label) bucket.items.push(entry)
      else buckets.push({ label, items: [entry] })
    })
    return buckets
  }, [entries, locale])

  const filtered = group !== 'ALL' || resource !== 'ALL' || actor !== 'ALL' || days > 0 || search.trim() !== ''

  function clear() {
    setGroup('ALL')
    setResource('ALL')
    setActor('ALL')
    setDays(0)
    setSearch('')
    setOffset(0)
  }

  return (
    <section className="hx-section">
      <div className="hx-section-head">
        <div>
          <div className="hx-eyebrow">
            {lab('Accountability · every request is recorded', 'ተጠያቂነት · እያንዳንዱ ጥያቄ ይመዘገባል')}
          </div>
          <h1>{lab('Audit log', 'የምዝገባ መዝገብ')}</h1>
          <p>
            {lab(
              'Who changed what, from where and when: sessions, plan and structure edits, weekly writes and approval decisions.',
              'ማን፣ ምን፣ ከየት እና መቼ ቀየረ፦ ክፍለ ጊዜዎች፣ የዕቅድና የመዋቅር ማሻሻያዎች፣ ሳምንታዊ ምዝገባዎችና የማጽደቅ ውሳኔዎች።',
            )}
          </p>
        </div>
        <div className="hx-head-actions">
          <button className="hx-btn hx-btn-ghost" onClick={() => refetch()} disabled={loading}>
            <RefreshCw size={15} className={loading ? 'hx-spin' : undefined} /> {lab('Refresh', 'አድስ')}
          </button>
        </div>
      </div>

      <div className="hx-kpi-grid">
        <article className="hx-kpi">
          <div className="hx-kpi-head">
            <span className="hx-kpi-icon is-teal">
              <Activity size={17} />
            </span>
            <span className="hx-pill">{lab('filtered', 'የተጣራ')}</span>
          </div>
          <p>{lab('Recorded events', 'የተመዘገቡ ክስተቶች')}</p>
          <strong>{summary?.total ?? 0}</strong>
          <small>{lab('matching the current filters', 'ከአሁኑ ማጣሪያ ጋር የሚዛመዱ')}</small>
        </article>
        <article className="hx-kpi">
          <div className="hx-kpi-head">
            <span className="hx-kpi-icon is-blue">
              <KeyRound size={17} />
            </span>
          </div>
          <p>{lab('Today', 'ዛሬ')}</p>
          <strong>{summary?.today ?? 0}</strong>
          <small>{lab('events since midnight', 'ከእኩለ ሌሊት ወዲህ')}</small>
        </article>
        <article className="hx-kpi">
          <div className="hx-kpi-head">
            <span className="hx-kpi-icon is-rose">
              <ShieldAlert size={17} />
            </span>
            <span className={`hx-pill ${failed ? 'is-returned' : 'is-approved'}`}>
              {failed ? lab('watch', 'ትኩረት') : lab('clean', 'ንጹህ')}
            </span>
          </div>
          <p>{lab('Failed sign-ins', 'ያልተሳኩ መግቢያዎች')}</p>
          <strong>{failed}</strong>
          <small>{lab('wrong password in this window', 'በዚህ ጊዜ ውስጥ')}</small>
        </article>
        <article className="hx-kpi">
          <div className="hx-kpi-head">
            <span className="hx-kpi-icon is-violet">
              <Users size={17} />
            </span>
          </div>
          <p>{lab('People involved', 'የተሳተፉ ሰዎች')}</p>
          <strong>{summary?.actors.length ?? 0}</strong>
          <small>{lab('distinct actors in this view', 'በዚህ እይታ የተለያዩ')}</small>
        </article>
      </div>

      <div className="hx-audit-bar">
        <label className="hx-search">
          <Search size={15} aria-hidden="true" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={lab('Search people, offices, records…', 'ሰዎችን፣ ጽ/ቤቶችን፣ መዝገቦችን ይፈልጉ…')}
            aria-label={lab('Search the audit log', 'የምዝገባ መዝገቡን ፈልግ')}
          />
        </label>
        <label className="hx-select">
          <span>{lab('Event', 'ክስተት')}</span>
          <select value={group} onChange={(event) => setGroup(event.target.value)}>
            {FILTER_GROUPS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="hx-select">
          <span>{lab('Area', 'ዘርፍ')}</span>
          <select value={resource} onChange={(event) => setResource(event.target.value)}>
            <option value="ALL">{lab('All areas', 'ሁሉም ዘርፎች')}</option>
            {[
              ...new Set([
                ...(summary?.by_resource ?? []).map((item) => item.resource),
                'SESSION',
                'ORG_STRUCTURE',
                'ROLE_PERMISSION',
              ]),
            ].map((key) => (
              <option key={key} value={key}>
                {RESOURCE_LABEL[key] ?? key}
              </option>
            ))}
          </select>
        </label>
        <label className="hx-select">
          <span>{lab('Person', 'ሰው')}</span>
          <select value={actor} onChange={(event) => setActor(event.target.value)}>
            <option value="ALL">{lab('Everyone', 'ሁሉም')}</option>
            <option value="me">{lab('Only me', 'እኔ ብቻ')}</option>
            {(summary?.actors ?? []).map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
        </label>
        <label className="hx-select">
          <span>{lab('Window', 'ጊዜ')}</span>
          <select value={days} onChange={(event) => setDays(Number(event.target.value))}>
            <option value={0}>{lab('Any time', 'ሁሉም ጊዜ')}</option>
            <option value={1}>{lab('Last 24 hours', 'ያለፉት 24 ሰዓት')}</option>
            <option value={7}>{lab('Last 7 days', 'ያለፉት 7 ቀናት')}</option>
            <option value={30}>{lab('Last 30 days', 'ያለፉት 30 ቀናት')}</option>
          </select>
        </label>
        {filtered && (
          <button className="hx-btn hx-btn-ghost hx-btn-tiny" onClick={clear}>
            <Filter size={13} /> {lab('Clear', 'አጽዳ')}
          </button>
        )}
      </div>

      <div className="hx-help-strip">
        <CircleHelp size={15} />
        <p>
          {lab(
            'Event narrows down what happened (a create, a weekly submit, a permission change). Area says which part of the workspace it touched. Person filters by who did it, and Window limits how far back to look. Open any row for the exact before and after values.',
            'ክስተት ምን እንደተፈጸመ ይገልጻል (መፍጠር፣ ሳምንታዊ ማስረከብ፣ የፈቃድ ለውጥ)። ዘርፍ የትኛው ክፍል እንደተነካ ይነግርዎታል። ሰው በማን እንደተፈጸመ፣ ጊዜ ደግሞ ምን ያህል ወደ ኋላ እንደሚመለከት ይወስናል። ትክክለኛዎቹን የቀድሞና የአሁን እሴቶች ለማየት ማንኛውንም ረድፍ ይክፈቱ።',
          )}
        </p>
      </div>

      <div className="hx-audit-layout">
        <article className="hx-panel hx-audit-feed">
          <header className="hx-panel-head">
            <div>
              <h2>{lab('Timeline', 'የጊዜ መስመር')}</h2>
              <p>
                {loading
                  ? lab('Reading the trail…', 'መዝገቡን በማንበብ ላይ…')
                  : `${entries.length} ${lab('of', 'ከ')} ${data?.count ?? 0} ${lab('events', 'ክስተቶች')}`}
              </p>
            </div>
            {loading && <Loader2 size={16} className="hx-spin" />}
          </header>

          {!entries.length && !loading ? (
            <div className="hx-empty-card is-compact">
              <ShieldCheck size={20} />
              <p>
                {lab(
                  'Nothing matches these filters. Widen the window or clear the search.',
                  'ከዚህ ማጣሪያ ጋር የሚዛመድ ነገር የለም። ጊዜውን ያስፋፉ ወይም ፍለጋውን ያጽዱ።',
                )}
              </p>
            </div>
          ) : (
            <div className="hx-audit-days">
              {grouped.map((bucket) => (
                <section key={bucket.label} className="hx-audit-day">
                  <h3 className="hx-audit-day-label">{bucket.label}</h3>
                  <ul className="hx-audit-list">
                    {bucket.items.map((entry) => {
                      const expanded = open === entry.id
                      const { verb, subject } = describe(entry, locale, lab)
                      const changed = diffRows(entry, locale, lab).length
                      const office = text(entry.payload?.office)
                      const context = office && !subject.includes(office) ? office : ''
                      return (
                        <li key={entry.id} className={`hx-audit-item ${expanded ? 'is-open' : ''}`}>
                          <button
                            type="button"
                            className="hx-audit-row"
                            onClick={() => setOpen(expanded ? null : entry.id)}
                            aria-expanded={expanded}
                          >
                            <span className={`hx-audit-icon ${ACTION_TONE[entry.action] ?? 'is-slate'}`}>
                              {iconFor(entry.action)}
                            </span>
                            <span className="hx-audit-copy">
                              <strong>
                                {entry.actor?.name ?? lab('Anonymous', 'ስም-አልባ')} <em>{verb}</em>
                                {subject && (
                                  <>
                                    {' '}
                                    <b>{subject}</b>
                                  </>
                                )}
                              </strong>
                              <span>
                                {changed > 0 && (
                                  <span className="hx-audit-count">
                                    {changed} {lab('changes', 'ለውጦች')}
                                  </span>
                                )}
                                {context && <b>{context}</b>}
                                {typeof entry.payload?.ip === 'string' && (
                                  <>
                                    <i className="hx-dot-sep" />
                                    <Globe size={11} /> {entry.payload.ip as string}
                                  </>
                                )}
                                <i className="hx-dot-sep" />
                                <code>{entry.resource}</code>
                              </span>
                            </span>
                            <span className="hx-audit-when">
                              <b>{relative(entry.created_at, locale)}</b>
                              <small>
                                {new Date(entry.created_at).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </small>
                            </span>
                            <ChevronDown size={15} className="hx-audit-chevron" />
                          </button>
                          {expanded && <AuditDetail entry={entry} locale={locale} lab={lab} />}
                        </li>
                      )
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}

          <footer className="hx-audit-foot">
            <span className="hx-audit-count-total">
              {lab(
                `Showing ${entries.length} of ${data?.count ?? 0} events`,
                `ከ${data?.count ?? 0} ክስተቶች መካከል ${entries.length} በመታየት ላይ`,
              )}
            </span>
            <Pagination
              count={data?.count ?? 0}
              limit={25}
              offset={offset}
              onOffsetChange={(next) => setOffset(next)}
            />
          </footer>
        </article>

        <aside className="hx-audit-side">
          <article className="hx-panel">
            <header className="hx-panel-head">
              <div>
                <h2>{lab('Activity breakdown', 'የተግባር ዝርዝር')}</h2>
                <p>{lab('Relative shares in this view', 'በዚህ እይታ ያለው አንጻራዊ ድርሻ')}</p>
              </div>
            </header>
            <ul className="hx-busiest">
              {busiest.map((item) => (
                <li key={item.action}>
                  <span>{describe({ action: item.action } as AuditEntry, locale, lab).verb}</span>
                  <div className="hx-busiest-bar">
                    <i
                      className={ACTION_TONE[item.action] ?? 'is-slate'}
                      style={{ width: `${Math.round((item.count / busiestMax) * 100)}%` }}
                    />
                  </div>
                  <b>{item.count}</b>
                </li>
              ))}
            </ul>
          </article>

          <article className="hx-panel">
            <header className="hx-panel-head">
              <div>
                <h2>{lab('People acting', 'የተሳተፉ ሰዎች')}</h2>
                <p>{lab('Accounts behind the events', 'ከክስተቶቹ ጀርባ ያሉ መለያዎች')}</p>
              </div>
            </header>
            {(summary?.actors ?? []).length > 0 ? (
              <ul className="hx-actors">
                {(summary?.actors ?? []).map((person) => {
                  const on = actor === String(person.id)
                  const initials = person.name
                    .split(' ')
                    .map((part) => part[0])
                    .filter(Boolean)
                    .slice(0, 2)
                    .join('')
                    .toUpperCase() || '?'
                  return (
                    <li key={person.id}>
                      <button
                        type="button"
                        className={on ? 'is-selected' : undefined}
                        onClick={() => setActor(on ? 'ALL' : String(person.id))}
                        title={on ? lab('Clear filter', 'ማጣሪያውን አጽዳ') : lab('Filter to this person', 'በዚህ ሰው አጣራ')}
                      >
                        <span className="hx-avatar is-tiny">{initials}</span>
                        <span>
                          <strong>{person.name}</strong>
                        </span>
                        <b>{person.count}</b>
                      </button>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="hx-audit-quiet">{lab('Nobody acted in this window.', 'በዚህ ጊዜ ውስጥ የተግባር ባለቤት የለም።')}</p>
            )}
          </article>

          <AuditGlossary locale={locale} />
        </aside>
      </div>
    </section>
  )
}
