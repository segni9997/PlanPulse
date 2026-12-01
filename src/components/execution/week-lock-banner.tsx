import React from 'react'
import { CalendarCheck, CalendarClock, LockKeyhole } from 'lucide-react'
import { makeLab, weekMark } from '@/i18n'
import type { Locale } from '@/i18n'
import { formatCalendarDate } from '@/lib/ethiopian'

export interface WeekLockBannerProps {
  locale: Locale
  focusWeek: number
  focusInfo?: {
    id: number
    sequence: number
    state: string
    is_locked?: boolean
    starts_on: string
    ends_on: string
  }
  focusState: string
  focusLocked: boolean
  openWeek?: {
    id: number
    sequence: number
    state: string
    starts_on: string
    ends_on: string
  }
  nextOpen?: {
    id: number
    sequence: number
    state: string
    starts_on: string
    ends_on: string
  }
  openOfficeDrafts: number
  canEditPast: boolean
  onJumpToOpenWeek: (seq: number) => void
}

export function WeekLockBanner({
  locale,
  focusWeek,
  focusInfo,
  focusState,
  focusLocked,
  openWeek,
  nextOpen,
  openOfficeDrafts,
  canEditPast,
  onJumpToOpenWeek,
}: WeekLockBannerProps) {
  const lab = makeLab(locale)
  const shortDate = (value?: string | null) => formatCalendarDate(value, locale)

  return (
    <div
      className={`hx-week-banner ${focusState === 'open' ? 'is-open' : focusState === 'upcoming' ? 'is-upcoming' : 'is-locked'}`}
    >
      {focusState === 'open' ? (
        <CalendarCheck size={17} />
      ) : focusState === 'upcoming' ? (
        <CalendarClock size={17} />
      ) : (
        <LockKeyhole size={17} />
      )}
      <div>
        <strong>
          {focusLocked
            ? lab(`Week ${focusWeek} is locked`, `ሳምንት ${focusWeek} ተቆልፏል`)
            : focusState === 'open'
              ? lab(`Week ${focusWeek} is open`, `ሳምንት ${focusWeek} ክፍት ነው`)
              : focusState === 'upcoming'
                ? lab(`Week ${focusWeek} is not open yet`, `ሳምንት ${focusWeek} ገና አልተከፈተም`)
                : lab(`Week ${focusWeek} is closed`, `ሳምንት ${focusWeek} ተዘግቷል`)}
        </strong>
        <span>
          {focusLocked
            ? lab(
                `Locked since ${shortDate(focusInfo?.ends_on)}. No role can enter values until it is unlocked in the reporting calendar.`,
                `ከ${shortDate(focusInfo?.ends_on)} ጀምሮ ተቆልፏል። በሪፖርት የቀን መርሃግብሩ እስኪከፈት ድረስ ማንኛውም ሚና እሴት ማስገባት አይችልም።`,
              )
            : focusState === 'open'
              ? lab(
                  `${shortDate(focusInfo?.starts_on)} → ${shortDate(focusInfo?.ends_on)} · ${
                    nextOpen
                      ? `the next week opens on ${shortDate(nextOpen.starts_on)}.`
                      : 'this is the last week of the cycle.'
                  }`,
                  `${shortDate(focusInfo?.starts_on)} → ${shortDate(focusInfo?.ends_on)} · ${
                    nextOpen
                      ? `ቀጣዩ ሳምንት በ${shortDate(nextOpen.starts_on)} ይከፈታል።`
                      : 'ይህ የዑደቱ የመጨረሻ ሳምንት ነው።'
                  }`,
                )
              : focusState === 'upcoming'
                ? lab(
                    `It opens on ${shortDate(focusInfo?.starts_on)}. Until then the cells stay read only.`,
                    `በ${shortDate(focusInfo?.starts_on)} ይከፈታል። እስከዚያው ሴሎቹ ሊነበቡ ብቻ ነው።`,
                  )
                : canEditPast
                  ? lab(
                      `Closed since ${shortDate(focusInfo?.ends_on)}. You can still correct it — saving a value sends that row back for approval.`,
                      `ከ${shortDate(focusInfo?.ends_on)} ጀምሮ ተዘግቷል። አሁንም ማስተካከል ይችላሉ — እሴት ማስቀመጥ ረድፉን ለግምገማ ይመልሳል።`,
                    )
                  : lab(
                      `Closed since ${shortDate(focusInfo?.ends_on)}. Approved and closed weeks can no longer change.`,
                      `ከ${shortDate(focusInfo?.ends_on)} ጀምሮ ተዘግቷል። የጸደቁና የተዘጉ ሳምንቶች ከእንግዲህ ሊቀየሩ አይችሉም።`,
                    )}
        </span>
      </div>
      <div className="hx-week-banner-actions">
        {openWeek && openWeek.sequence !== focusWeek && (
          <button className="hx-btn hx-btn-ghost" onClick={() => onJumpToOpenWeek(openWeek.sequence)}>
            <CalendarCheck size={14} /> {lab('Jump to the open week', 'ወደ ክፍቱ ሳምንት ሂድ')} · {weekMark(locale, openWeek.sequence)}
          </button>
        )}
        {openOfficeDrafts > 0 && (
          <span className="hx-pill is-pending">
            {openOfficeDrafts} {lab('drafts in the open week', 'ረቂቆች በክፍቱ ሳምንት')}
          </span>
        )}
      </div>
    </div>
  )
}
