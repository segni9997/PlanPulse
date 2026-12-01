'use client'

import React, { useState, useEffect, useMemo, useRef } from 'react'
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Check, RotateCcw } from 'lucide-react'
import { makeLab } from '@/i18n'
import type { Locale } from '@/i18n'
import {
  ETHIOPIAN_MONTHS_AM,
  toEthiopian,
  ethiopianToIso,
  usesEthiopianCalendar,
} from '@/lib/ethiopian'
import type { EthiopianDate } from '@/lib/ethiopian'

export interface EthiopianCalendarPickerProps {
  /** Gregorian ISO date string (YYYY-MM-DD) */
  value?: string
  onChange: (isoDate: string) => void
  locale: Locale
  onClose?: () => void
}

/** Day abbreviations for Monday through Sunday in Amharic */
const ETHIOPIAN_WEEKDAYS_SHORT = ['ሰኞ', 'ማክ', 'ረቡ', 'ሐሙ', 'ዓር', 'ቅዳ', 'እሑ']

export function EthiopianCalendarPicker({
  value,
  onChange,
  locale,
  onClose,
}: EthiopianCalendarPickerProps) {
  const lab = makeLab(locale)

  // Current today in Ethiopian
  const todayEth = useMemo(() => {
    const today = new Date()
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
    return toEthiopian(iso) || { year: 2019, month: 1, day: 1 }
  }, [])

  // Selected date parsed to Ethiopian
  const selectedEth = useMemo(() => {
    return value ? toEthiopian(value) : null
  }, [value])

  // Active view: month and year
  const [viewYear, setViewYear] = useState<number>(() => selectedEth?.year ?? todayEth.year)
  const [viewMonth, setViewMonth] = useState<number>(() => selectedEth?.month ?? todayEth.month)

  // Update view when selectedEth changes externally
  useEffect(() => {
    if (selectedEth) {
      setViewYear(selectedEth.year)
      setViewMonth(selectedEth.month)
    }
  }, [selectedEth])

  // Month days count (months 1-12 have 30 days; Pagume has 5 or 6 in leap year)
  const daysInMonth = useMemo(() => {
    if (viewMonth === 13) {
      return viewYear % 4 === 3 ? 6 : 5
    }
    return 30
  }, [viewYear, viewMonth])

  // Calculate day-of-week offset for day 1 of view month
  // Monday = 0, Tuesday = 1, ..., Sunday = 6
  const startDayOffset = useMemo(() => {
    const iso = ethiopianToIso({ year: viewYear, month: viewMonth, day: 1 })
    if (!iso) return 0
    const d = new Date(iso + 'T00:00:00')
    const jsDay = d.getDay() // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
    return (jsDay + 6) % 7
  }, [viewYear, viewMonth])

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewMonth(13)
      setViewYear((y) => y - 1)
    } else {
      setViewMonth((m) => m - 1)
    }
  }

  const handleNextMonth = () => {
    if (viewMonth === 13) {
      setViewMonth(1)
      setViewYear((y) => y + 1)
    } else {
      setViewMonth((m) => m + 1)
    }
  }

  const handleSelectDay = (day: number) => {
    const iso = ethiopianToIso({ year: viewYear, month: viewMonth, day })
    if (iso) {
      onChange(iso)
      if (onClose) onClose()
    }
  }

  const handleSelectToday = () => {
    const iso = ethiopianToIso(todayEth)
    if (iso) {
      setViewYear(todayEth.year)
      setViewMonth(todayEth.month)
      onChange(iso)
      if (onClose) onClose()
    }
  }

  const handleClear = () => {
    onChange('')
    if (onClose) onClose()
  }

  // Generate Year options around current view year (e.g. 2010 to 2026 ዓ.ም)
  const yearOptions = useMemo(() => {
    const years: number[] = []
    const startYear = Math.min(2010, todayEth.year - 5)
    const endYear = Math.max(2028, todayEth.year + 7)
    for (let y = startYear; y <= endYear; y++) {
      years.push(y)
    }
    return years
  }, [todayEth.year])

  return (
    <div className="hx-eth-calendar-popover" onClick={(e) => e.stopPropagation()}>
      {/* Calendar Header with Month/Year Navigation */}
      <div className="hx-eth-cal-header">
        <button
          type="button"
          className="hx-eth-cal-nav-btn"
          onClick={handlePrevMonth}
          title={lab('Previous month', 'ያለፈው ወር')}
          aria-label="Previous month"
        >
          <ChevronLeft size={16} />
        </button>

        <div className="hx-eth-cal-selectors">
          {/* Month Select */}
          <select
            className="hx-eth-cal-select"
            value={viewMonth}
            onChange={(e) => setViewMonth(Number(e.target.value))}
          >
            {ETHIOPIAN_MONTHS_AM.map((mName, idx) => (
              <option key={idx + 1} value={idx + 1}>
                {mName} ({idx + 1})
              </option>
            ))}
          </select>

          {/* Year Select */}
          <select
            className="hx-eth-cal-select"
            value={viewYear}
            onChange={(e) => setViewYear(Number(e.target.value))}
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y} ዓ.ም
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          className="hx-eth-cal-nav-btn"
          onClick={handleNextMonth}
          title={lab('Next month', 'ቀጣይ ወር')}
          aria-label="Next month"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {/* Weekday Labels (Monday through Sunday) */}
      <div className="hx-eth-cal-weekdays">
        {ETHIOPIAN_WEEKDAYS_SHORT.map((wd, i) => (
          <span key={i} className={`hx-eth-cal-weekday ${i >= 5 ? 'is-weekend' : ''}`}>
            {wd}
          </span>
        ))}
      </div>

      {/* Days Grid */}
      <div className="hx-eth-cal-grid">
        {/* Leading blank spacers */}
        {Array.from({ length: startDayOffset }).map((_, i) => (
          <span key={`spacer-${i}`} className="hx-eth-cal-day is-empty" />
        ))}

        {/* Days of current Ethiopian month */}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const dayNum = i + 1
          const isSelected =
            selectedEth &&
            selectedEth.year === viewYear &&
            selectedEth.month === viewMonth &&
            selectedEth.day === dayNum
          const isToday =
            todayEth.year === viewYear &&
            todayEth.month === viewMonth &&
            todayEth.day === dayNum

          return (
            <button
              key={`day-${dayNum}`}
              type="button"
              className={`hx-eth-cal-day ${isSelected ? 'is-selected' : ''} ${isToday ? 'is-today' : ''}`}
              onClick={() => handleSelectDay(dayNum)}
            >
              <span>{dayNum}</span>
              {isToday && <span className="hx-eth-today-dot" />}
            </button>
          )
        })}
      </div>

      {/* Footer Quick Actions */}
      <div className="hx-eth-cal-footer">
        <button
          type="button"
          className="hx-eth-footer-btn"
          onClick={handleSelectToday}
          title={lab('Select today', 'ዛሬን ይምረጡ')}
        >
          <CalendarIcon size={12} />
          <span>{lab('Today', 'ዛሬ')}</span>
        </button>

        <button
          type="button"
          className="hx-eth-footer-btn is-clear"
          onClick={handleClear}
          title={lab('Clear date', 'ቀን አጽዳ')}
        >
          <RotateCcw size={12} />
          <span>{lab('Clear', 'አጽዳ')}</span>
        </button>
      </div>
    </div>
  )
}
