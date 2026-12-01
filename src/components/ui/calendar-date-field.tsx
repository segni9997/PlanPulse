'use client'

/**
 * A date field that speaks the calendar of the active language.
 *
 * English and Afaan Oromo keep the browser's own Gregorian picker. Amharic
 * writes dates in the Ethiopian calendar, which now includes an interactive
 * popover calendar picker and manual typed entry (`ዓመት-ወር-ቀን`). The stored
 * value is always Gregorian ISO, so the calendar APIs never have to know which
 * calendar the reader uses.
 */

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Calendar as CalendarIcon } from 'lucide-react'
import { makeLab } from '@/i18n'
import type { Locale } from '@/i18n'
import {
  ethiopianInputValue,
  formatGregorianShort,
  parseEthiopianInput,
  usesEthiopianCalendar,
} from '@/lib/ethiopian'
import { EthiopianCalendarPicker } from './ethiopian-calendar-picker'

interface Props {
  /** `YYYY-MM-DD`, or `YYYY-MM-DDTHH:mm` for a deadline. Empty means unset. */
  value: string
  onChange: (value: string) => void
  locale: Locale
  mode?: 'date' | 'datetime'
  ariaLabel: string
}

export function CalendarDateField({ value, onChange, locale, mode = 'date', ariaLabel }: Props) {
  const lab = makeLab(locale)
  const ethiopian = usesEthiopianCalendar(locale)
  const isoDate = value ? value.slice(0, 10) : ''
  const time = mode === 'datetime' && value.includes('T') ? value.slice(11, 16) : ''

  const [text, setText] = useState(() => ethiopianInputValue(isoDate))
  const [invalid, setInvalid] = useState(false)
  const [openPicker, setOpenPicker] = useState(false)
  const [pickerPosition, setPickerPosition] = useState<{ top: number; left: number; width: number } | null>(null)
  const containerRef = useRef<HTMLSpanElement>(null)
  const emitted = useRef('')

  // Click-outside listener for closing calendar popover
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node
      const inPicker = target instanceof Element && target.closest('.hx-eth-calendar-layer')
      if (containerRef.current && !containerRef.current.contains(target) && !inPicker) {
        setOpenPicker(false)
      }
    }
    if (openPicker) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [openPicker])

  useEffect(() => {
    if (!openPicker) {
      setPickerPosition(null)
      return
    }

    const positionPicker = () => {
      const bounds = containerRef.current?.getBoundingClientRect()
      if (!bounds) return

      const margin = 8
      const width = Math.min(270, window.innerWidth - margin * 2)
      const height = Math.min(360, window.innerHeight - margin * 2)
      const left = Math.max(margin, Math.min(bounds.left, window.innerWidth - width - margin))
      const below = bounds.bottom + margin
      const top = below + height <= window.innerHeight - margin
        ? below
        : Math.max(margin, bounds.top - height - margin)

      setPickerPosition({ top, left, width })
    }

    positionPicker()
    window.addEventListener('resize', positionPicker)
    window.addEventListener('scroll', positionPicker, true)
    return () => {
      window.removeEventListener('resize', positionPicker)
      window.removeEventListener('scroll', positionPicker, true)
    }
  }, [openPicker])

  // Track edits made elsewhere (opening another week, a server reload), but
  // leave the caret alone while the reader is typing this field.
  useEffect(() => {
    if (value === emitted.current) return
    setText(ethiopianInputValue(isoDate))
    setInvalid(false)
  }, [value, isoDate])

  function emit(nextIsoDate: string, nextTime = time) {
    const next = mode === 'datetime' ? `${nextIsoDate}T${nextTime || '23:59'}` : nextIsoDate
    emitted.current = next
    onChange(next)
  }

  if (!ethiopian) {
    if (mode === 'datetime') {
      return (
        <input
          type="datetime-local"
          className="hx-cal-input"
          value={value}
          onChange={(event) => {
            emitted.current = event.target.value
            onChange(event.target.value)
          }}
          aria-label={ariaLabel}
        />
      )
    }
    return (
      <input
        type="date"
        className="hx-cal-input"
        value={isoDate}
        onChange={(event) => emit(event.target.value)}
        aria-label={ariaLabel}
      />
    )
  }

  function handleText(next: string) {
    setText(next)
    if (!next.trim()) {
      setInvalid(false)
      emit('')
      return
    }
    const iso = parseEthiopianInput(next)
    setInvalid(iso === null)
    if (iso) emit(iso)
  }

  return (
    <span className="hx-cal-ethiopic" ref={containerRef} style={{ position: 'relative' }}>
      <div className="hx-cal-ethiopic-input-wrap">
        <input
          type="text"
          inputMode="numeric"
          className={`hx-cal-input ${invalid ? 'is-invalid' : ''}`}
          value={text}
          placeholder="2019-08-10"
          title={lab('Ethiopian date: year-month-day', 'የኢትዮጵያ ቀን፡ ዓመት-ወር-ቀን')}
          onChange={(event) => handleText(event.target.value)}
          onFocus={() => setOpenPicker(true)}
          aria-label={ariaLabel}
          aria-invalid={invalid}
        />
        <button
          type="button"
          className="hx-cal-picker-trigger"
          onClick={() => setOpenPicker((prev) => !prev)}
          title={lab('Open Ethiopian Calendar', 'የኢትዮጵያ ካላንደር ክፈት')}
          aria-label="Open Ethiopian Calendar"
        >
          <CalendarIcon size={14} />
        </button>
      </div>

      {mode === 'datetime' && (
        <input
          type="time"
          className="hx-cal-input"
          value={time || '23:59'}
          onChange={(event) => {
            if (isoDate) emit(isoDate, event.target.value)
          }}
          aria-label={lab('Deadline time', 'የመጨረሻ ሰዓት')}
        />
      )}

      <small className={invalid ? 'is-invalid' : ''}>
        {invalid
          ? lab('Check the date: year-month-day, for example 2019-08-10.', 'ቀኑን ያረጋግጡ፡ ዓመት-ወር-ቀን፤ ለምሳሌ 2019-08-10።')
          : isoDate
            ? lab(`Gregorian ${formatGregorianShort(isoDate)}`, `ግሪጎሪያን ${formatGregorianShort(isoDate)}`)
            : lab('Year-month-day', 'ዓመት-ወር-ቀን')}
      </small>

      {/* Interactive Ethiopian Calendar Popover */}
      {openPicker && pickerPosition && typeof document !== 'undefined' &&
        createPortal(
          <div
            className="hx-eth-calendar-layer"
            style={{
              position: 'fixed',
              top: pickerPosition.top,
              left: pickerPosition.left,
              width: pickerPosition.width,
              zIndex: 1200,
            }}
          >
            <EthiopianCalendarPicker
              value={isoDate}
              locale={locale}
              onChange={(nextIso) => {
                setText(ethiopianInputValue(nextIso))
                setInvalid(false)
                emit(nextIso)
              }}
              onClose={() => setOpenPicker(false)}
            />
          </div>,
          document.body,
        )}
    </span>
  )
}
