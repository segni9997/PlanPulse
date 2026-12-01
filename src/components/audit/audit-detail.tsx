import React from 'react'
import { ArrowRight } from 'lucide-react'
import { formatCalendarDate, formatCalendarDateTime } from '@/lib/ethiopian'
import { localeTag, weekMark } from '@/i18n'
import type { Locale } from '@/i18n'
import type { AuditEntry } from '@/lib/types'
import {
  FIELD_LABEL,
  isRecord,
  text,
  describe,
  type Lab,
} from './audit-constants'

export function fieldLabel(field: string, lab: Lab): string {
  const named = FIELD_LABEL[field]
  if (named) return named(lab)
  const words = field.replace(/_/g, ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export function formatValue(value: unknown, locale: Locale, lab: Lab): string {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'boolean') return value ? lab('Yes', 'አዎ') : lab('No', 'አይ')
  if (typeof value === 'number') return new Intl.NumberFormat(localeTag(locale)).format(value)
  if (Array.isArray(value)) {
    return value.length ? value.map((item) => formatValue(item, locale, lab)).join(' · ') : '—'
  }
  if (isRecord(value)) return JSON.stringify(value)
  const raw = String(value)
  if (/^\d{4}-\d{2}-\d{2}T/.test(raw)) return formatCalendarDateTime(raw, locale)
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return formatCalendarDate(raw, locale)
  return raw
}

export type DiffRow = {
  field: string
  list: boolean
  before: string
  after: string
  added: string[]
  removed: string[]
}

export function diffRows(entry: AuditEntry, locale: Locale, lab: Lab): DiffRow[] {
  const payload = entry.payload ?? {}
  const before = payload.before
  const after = payload.after
  if (!isRecord(before) && !isRecord(after)) {
    if (before === undefined && after === undefined) return []
    const was = formatValue(before, locale, lab)
    const now = formatValue(after, locale, lab)
    return was === now ? [] : [{ field: 'value', list: false, before: was, after: now, added: [], removed: [] }]
  }
  const left = isRecord(before) ? before : {}
  const right = isRecord(after) ? after : {}
  const rows: DiffRow[] = []
  for (const field of [...new Set([...Object.keys(left), ...Object.keys(right)])]) {
    const was = left[field]
    const now = right[field]
    if (Array.isArray(was) || Array.isArray(now)) {
      const start = Array.isArray(was) ? was.map((item) => String(item)) : []
      const end = Array.isArray(now) ? now.map((item) => String(item)) : []
      const removed = start.filter((item) => !end.includes(item))
      const added = end.filter((item) => !start.includes(item))
      if (removed.length || added.length) {
        rows.push({ field, list: true, before: start.join(' · '), after: end.join(' · '), added, removed })
      }
      continue
    }
    const wasText = formatValue(was, locale, lab)
    const nowText = formatValue(now, locale, lab)
    if (wasText !== nowText) {
      rows.push({ field, list: false, before: wasText, after: nowText, added: [], removed: [] })
    }
  }
  return rows
}

const FACT_LABEL: Record<string, (lab: Lab) => string> = {
  office: (lab) => lab('Office', 'ጽ/ቤት'),
  subcity: (lab) => lab('Sub-city', 'ክፍለ ከተማ'),
  cluster: (lab) => lab('Cluster', 'ክላስተር'),
  role: (lab) => lab('Role', 'ሚና'),
  goal: (lab) => lab('Outcome', 'ውጤት'),
  action: (lab) => lab('Action', 'ተግባር'),
  week: (lab) => lab('Week', 'ሳምንት'),
  language: (lab) => lab('Language', 'ቋንቋ'),
  table: (lab) => lab('Table', 'ሠንጠረዥ'),
  column: (lab) => lab('Field', 'መስክ'),
  code: (lab) => lab('Code', 'ኮድ'),
  value: (lab) => lab('Reported value', 'የተመዘገበ እሴት'),
  count: (lab) => lab('Rows', 'ረድፎች'),
  granted: (lab) => lab('Rules granted', 'የተሰጡ ህጎች'),
  username: (lab) => lab('Username', 'የመግቢያ ስም'),
  attempts_left: (lab) => lab('Attempts left', 'የቀሩ ሙከራዎች'),
  locked: (lab) => lab('Account locked', 'አካውንት ተቆልፏል'),
  retry_after: (lab) => lab('Unlocks in (minutes)', 'በደቂቃ ውስጥ ይከፈታል'),
  password_changed: (lab) => lab('Password replaced', 'የይለፍ ቃል ተቀይሯል'),
  note: (lab) => lab('Note', 'ማስታወሻ'),
  ip: (lab) => lab('IP address', 'የአይፒ አድራሻ'),
  agent: (lab) => lab('Browser', 'አሳሽ'),
}

const FACT_SKIP = new Set(['before', 'after', 'items', 'added', 'revoked', 'actions', 'kind', 'target'])

export function factRows(entry: AuditEntry, spoken: string, locale: Locale, lab: Lab) {
  const payload = entry.payload ?? {}
  const rows: { key: string; label: string; value: string }[] = []
  const inSnapshot = (key: string) =>
    (isRecord(payload.before) && key in payload.before) ||
    (isRecord(payload.after) && key in payload.after)
  for (const key of Object.keys(FACT_LABEL)) {
    if (FACT_SKIP.has(key) || !(key in payload) || inSnapshot(key)) continue
    const value = formatValue(payload[key], locale, lab)
    if (value === '—' || spoken.includes(value)) continue
    rows.push({ key, label: FACT_LABEL[key](lab), value })
  }
  return rows
}

export function Chips({ items, tone }: { items: string[]; tone: 'add' | 'remove' | 'plain' }) {
  return (
    <ul className={`hx-chips is-${tone}`}>
      {items.map((item, index) => (
        <li key={`${item}-${index}`}>{item}</li>
      ))}
    </ul>
  )
}

export function SnapshotGrid({
  title,
  data,
  locale,
  lab,
}: {
  title: string
  data: Record<string, unknown>
  locale: Locale
  lab: Lab
}) {
  return (
    <section>
      <h4>{title}</h4>
      <dl>
        {Object.entries(data).map(([field, value]) => (
          <div key={field}>
            <dt>{fieldLabel(field, lab)}</dt>
            <dd>
              {Array.isArray(value) ? (
                value.length ? (
                  <Chips items={value.map((item) => String(item))} tone="plain" />
                ) : (
                  '—'
                )
              ) : (
                formatValue(value, locale, lab)
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export function AuditDetail({ entry, locale, lab }: { entry: AuditEntry; locale: Locale; lab: Lab }) {
  const payload = entry.payload ?? {}
  const spoken = describe(entry, locale, lab).subject
  const rows = diffRows(entry, locale, lab)
  const facts = factRows(entry, spoken, locale, lab)
  const items = Array.isArray(payload.items) ? payload.items.filter(isRecord) : []
  const added = Array.isArray(payload.added) ? payload.added.map((item) => String(item)) : []
  const revoked = Array.isArray(payload.revoked) ? payload.revoked.map((item) => String(item)) : []
  const submitted = Array.isArray(payload.actions) ? payload.actions.map((item) => String(item)) : []
  const before = isRecord(payload.before) ? payload.before : null
  const after = isRecord(payload.after) ? payload.after : null
  const compared = payload.before !== undefined && payload.after !== undefined

  return (
    <div className="hx-audit-detail">
      {items.length > 0 && (
        <section>
          <h4>{lab('Rows in this save', 'በዚህ ማስቀመጥ ውስጥ ያሉ ረድፎች')}</h4>
          <div className="hx-bulk">
            <table className="hx-diff">
              <thead>
                <tr>
                  <th>{lab('Action', 'ተግባር')}</th>
                  <th>{lab('Week', 'ሳምንት')}</th>
                  <th>{lab('Before', 'በፊት')}</th>
                  <th>{lab('After', 'በኋላ')}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((row, index) => (
                  <tr key={index}>
                    <td>{text(row.action) || '—'}</td>
                    <td>{typeof row.week === 'number' ? weekMark(locale, row.week) : '—'}</td>
                    <td className="is-before">{formatValue(row.before, locale, lab)}</td>
                    <td className="is-after">{formatValue(row.after, locale, lab)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {typeof payload.truncated === 'number' && payload.truncated > 0 && (
            <p className="hx-audit-more-line">
              {lab(
                `${payload.truncated} more row(s) are not listed.`,
                `ተጨማሪ ${payload.truncated} ረድፎች አልተዘረዘሩም።`,
              )}
            </p>
          )}
        </section>
      )}

      {rows.length > 0 && (
        <section>
          <h4>
            {lab('What changed', 'የተቀየረው')} · {rows.length}
          </h4>
          <ul className="hx-changes">
            {rows.map((row) => (
              <li key={row.field}>
                <span className="hx-changes-field">{fieldLabel(row.field, lab)}</span>
                {row.list ? (
                  <span className="hx-changes-move">
                    {row.removed.length > 0 && <Chips items={row.removed} tone="remove" />}
                    {row.added.length > 0 && <Chips items={row.added} tone="add" />}
                  </span>
                ) : (
                  <span className="hx-changes-values">
                    <span className="is-before">{row.before}</span>
                    <ArrowRight size={12} aria-hidden="true" />
                    <span className="is-after">{row.after}</span>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {!compared && after && (
        <SnapshotGrid
          title={
            entry.action === 'CREATE'
              ? lab('Created with', 'የተፈጠረበት')
              : lab('Now reads', 'አሁን ያነብባል')
          }
          data={after}
          locale={locale}
          lab={lab}
        />
      )}
      {!compared && before && (
        <SnapshotGrid
          title={lab('As it was deleted', 'በተሰረዘ ጊዜ')}
          data={before}
          locale={locale}
          lab={lab}
        />
      )}

      {(added.length > 0 || revoked.length > 0) && (
        <section>
          <h4>{lab('Permissions that moved', 'የተንቀሳቀሱ ፈቃዶች')}</h4>
          <div className="hx-changes-move">
            {revoked.length > 0 && <Chips items={revoked} tone="remove" />}
            {added.length > 0 && <Chips items={added} tone="add" />}
          </div>
        </section>
      )}

      {submitted.length > 0 && (
        <section>
          <h4>{lab('Actions submitted', 'የተረከቡ ተግባራት')}</h4>
          <Chips items={submitted} tone="plain" />
          {typeof payload.truncated === 'number' && payload.truncated > 0 && (
            <p className="hx-audit-more-line">
              {lab(
                `${payload.truncated} more action(s) are not listed.`,
                `ተጨማሪ ${payload.truncated} ተግባራት አልተዘረዘሩም።`,
              )}
            </p>
          )}
        </section>
      )}

      {compared && rows.length === 0 && (
        <p className="hx-audit-quiet-inline">
          {lab('Saved, but no stored value changed.', 'ተቀምጧል፣ ነገር ግን የተቀመጠ እሴት አልተቀየረም።')}
        </p>
      )}

      {facts.length > 0 && (
        <dl className="hx-audit-facts">
          {facts.map((fact) => (
            <div key={fact.key}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}
