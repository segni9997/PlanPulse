'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, CornerDownLeft, Search } from 'lucide-react'
import { useWorkspace } from '@/components/workspace-provider'
import { localizedText, makeLab } from '@/i18n'
import type { Locale } from '@/i18n'
import type { Section } from '@/lib/preferences'

export type { Section }

interface PaletteEntry {
  id: string
  label: string
  hint: string
  group: 'Go to' | 'Action' | 'Office'
  run: () => void
}

export function CommandPalette({
  open,
  onClose,
  onNavigate,
  locale,
}: {
  open: boolean
  onClose: () => void
  onNavigate: (section: Section) => void
  locale: Locale
}) {
  const { bootstrap, rows, setFilters, pendingApprovals } = useWorkspace()
  const waiting = pendingApprovals
  const lab = makeLab(locale)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const entries = useMemo<PaletteEntry[]>(() => {
    const sections: { id: Section; label: string }[] = [
      { id: 'overview', label: lab('Overview', 'አጠቃላይ እይታ') },
      { id: 'plan', label: lab('90-Day plan', 'የ90 ቀናት እቅድ') },
      { id: 'execution', label: lab('Weekly execution', 'ሳምንታዊ አፈጻጸም') },
      { id: 'calendar', label: lab('Reporting weeks', 'የሪፖርት ሳምንታት') },
      { id: 'quarters', label: lab('Quarters & years', 'ሩብ ዓመታት እና ዓመታት') },
      { id: 'historical', label: lab('Historical data ingestion', 'የቀደመ እቅድ እና ሪፖርት ማስገቢያ') },
      { id: 'approvals', label: lab('Approvals queue', 'የማጽደቅ ወረፋ') },
      { id: 'reports', label: lab('Reports & export', 'ሪፖርቶች እና ማውጣት') },
      { id: 'access', label: lab('Roles & access', 'ሚና እና ፈቃድ') },
      { id: 'audit', label: lab('Audit log', 'የምዝገባ መዝገብ') },
    ]
    const goTo = sections.map((section) => ({
      id: `section-${section.id}`,
      label: section.label,
      hint: lab('Section', 'ክፍል'),
      group: 'Go to' as const,
      run: () => onNavigate(section.id),
    }))
    const actions = rows.slice(0, 40).map((row) => ({
      id: `action-${row.id}`,
      label: localizedText(row.translations?.action, 'title', locale, row.action, row.action_am),
      hint: `${row.code} · ${localizedText(row.translations?.office, 'name', locale, row.office, row.office_am)}`,
      group: 'Action' as const,
      run: () => {
        setFilters({ search: row.action, office: 'all', cluster: 'all' })
        onNavigate('execution')
      },
    }))
    const offices = (bootstrap?.offices ?? []).map((office) => ({
      id: `office-${office.id}`,
      label: localizedText(office.translations, 'name', locale, office.name, office.name_am),
      hint: `${office.code} · ${localizedText(
        bootstrap?.clusters.find((cluster) => cluster.id === office.cluster_id)?.translations,
        'name',
        locale,
        bootstrap?.clusters.find((cluster) => cluster.id === office.cluster_id)?.name ?? '',
        bootstrap?.clusters.find((cluster) => cluster.id === office.cluster_id)?.name_am,
      )}`,
      group: 'Office' as const,
      run: () => {
        setFilters({ office: office.id, search: '' })
        onNavigate('execution')
      },
    }))
    return [...goTo, ...actions, ...offices]
  }, [rows, bootstrap, onNavigate, setFilters, lab, locale])

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const matched = needle
      ? entries.filter((entry) => `${entry.label} ${entry.hint}`.toLowerCase().includes(needle))
      : entries.slice(0, 8)
    return matched.slice(0, 9)
  }, [entries, query])

  useEffect(() => {
    if (!open) return
    setQuery('')
    setActive(0)
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus())
    return () => window.cancelAnimationFrame(frame)
  }, [open])

  useEffect(() => {
    setActive(0)
  }, [query])

  if (!open) return null

  return (
    <div className="hx-palette-overlay" role="presentation" onMouseDown={onClose}>
      <div className="hx-palette" role="dialog" aria-modal="true" aria-label={lab('Command palette', 'የትዕዛዝ ፓሌት')} onMouseDown={(event) => event.stopPropagation()}>
        <div className="hx-palette-input">
          <Search size={17} />
          <input
            ref={inputRef}
            value={query}
            placeholder={lab('Jump to a section, action or office…', 'ወደ ክፍል፣ ተግባር ወይም ጽ/ቤት ዝለል…')}
            aria-label={lab('Search workspace', 'የስራ ቦታ ፈልግ')}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                setActive((current) => Math.min(current + 1, results.length - 1))
              }
              if (event.key === 'ArrowUp') {
                event.preventDefault()
                setActive((current) => Math.max(current - 1, 0))
              }
              if (event.key === 'Enter') {
                event.preventDefault()
                const entry = results[active]
                if (entry) {
                  entry.run()
                  onClose()
                }
              }
              if (event.key === 'Escape') onClose()
            }}
          />
          <kbd>ESC</kbd>
        </div>
        <ul className="hx-palette-list">
          {results.map((entry, index) => (
            <li key={entry.id}>
              <button
                className={index === active ? 'is-active' : ''}
                onMouseEnter={() => setActive(index)}
                onClick={() => {
                  entry.run()
                  onClose()
                }}
              >
                <span className="hx-palette-group">
                  {entry.group === 'Go to'
                    ? lab('Go to', 'ሂድ ወደ')
                    : entry.group === 'Action'
                      ? lab('Action', 'ተግባር')
                      : lab('Office', 'ጽ/ቤት')}
                </span>
                <span className="hx-palette-label">{entry.label}</span>
                <span className="hx-palette-hint">{entry.hint}</span>
                {index === active ? <CornerDownLeft size={14} /> : <ArrowRight size={14} />}
              </button>
            </li>
          ))}
          {!results.length && <li className="hx-palette-empty">{lab(`No match for “${query}”.`, `ለ“${query}” ተመሳሳይ የለም።`)}</li>}
        </ul>
        <div className="hx-palette-foot">
          <span>{lab('↑↓ to navigate', '↑↓ ለመንቀሳቀስ')}</span>
          <span>{lab('↵ to open', '↵ ለመክፈት')}</span>
          <span>{waiting ? lab(`${waiting} waiting items`, `${waiting} በመጠባበቅ ላይ`) : lab('Everything reviewed', 'ሁሉም ተገምግሟል')}</span>
        </div>
      </div>
    </div>
  )
}
