'use client'

import React from 'react'
import { AlertTriangle, Clock, LogOut, RefreshCw, ShieldAlert } from 'lucide-react'
import { makeLab } from '@/i18n'
import type { Locale } from '@/i18n'

export interface SessionTimeoutModalProps {
  open: boolean
  remainingSeconds: number
  dirtyCount: number
  locale: Locale
  isWorkdayExpiring?: boolean
  onStaySignedIn: () => void
  onLogOut: () => void
}

export function SessionTimeoutModal({
  open,
  remainingSeconds,
  dirtyCount,
  locale,
  isWorkdayExpiring = false,
  onStaySignedIn,
  onLogOut,
}: SessionTimeoutModalProps) {
  if (!open) return null

  const lab = makeLab(locale)
  const minutes = Math.floor(Math.max(0, remainingSeconds) / 60)
  const seconds = Math.max(0, remainingSeconds) % 60
  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-timeout-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl bg-white p-6 shadow-2xl border border-[#e2e9e6] dark:bg-[#14231e] dark:border-[#223830]">
        {/* Top Accent Warning Bar */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-500 via-rose-500 to-amber-500 animate-pulse" />

        <div className="flex items-start gap-4 mb-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200/60 dark:border-amber-900/50">
            {isWorkdayExpiring ? <ShieldAlert className="h-6 w-6" /> : <Clock className="h-6 w-6 animate-spin-slow" />}
          </div>
          <div className="flex-1 min-w-0">
            <h2 id="session-timeout-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {isWorkdayExpiring
                ? lab('Workday Session Ending', 'የስራ ቀን ክፍለ ጊዜ ሊጠናቀቅ ነው')
                : lab('Session Timeout Warning', 'የክፍለ ጊዜ ማብቂያ ማስጠንቀቂያ')}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {isWorkdayExpiring
                ? lab(
                    'Your absolute workday session limit is ending. For compliance and security, you will need to re-authenticate.',
                    'የተፈቀደው የስራ ቀን ክፍለ ጊዜ ገደብ ሊጠናቀቅ ነው። ለደህንነት ሲባል እንደገና መግባት ይኖርብዎታል።',
                  )
                : lab(
                    'You have been inactive. For your account security, you will be automatically signed out in:',
                    'በእንቅስቃሴ ማነስ ምክንያት ለደህንነት ሲባል በቅርቡ ይወጣሉ:',
                  )}
            </p>
          </div>
        </div>

        {/* Countdown Timer Display */}
        <div className="my-5 flex flex-col items-center justify-center rounded-xl bg-amber-50/70 p-4 border border-amber-100 dark:bg-amber-950/20 dark:border-amber-900/40">
          <span className="text-xs font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-400">
            {lab('Time Remaining', 'የቀረው ጊዜ')}
          </span>
          <span className="font-mono text-4xl font-extrabold tracking-tight text-amber-600 dark:text-amber-300">
            {formattedTime}
          </span>
        </div>

        {/* Unsaved Draft Protection Notice */}
        {dirtyCount > 0 && (
          <div className="mb-5 flex items-start gap-2.5 rounded-lg bg-teal-50/80 p-3 text-xs text-teal-900 dark:bg-teal-950/30 dark:text-teal-200 border border-teal-200/60 dark:border-teal-900/50">
            <AlertTriangle className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400 mt-0.5" />
            <div className="flex-1">
              <strong className="font-semibold">
                {lab('Unsaved Drafts Protected', 'ያልተቀመጡ ረቂቆች ተጠብቀዋል')}
              </strong>
              <p className="mt-0.5 opacity-90">
                {lab(
                  `You have ${dirtyCount} unsaved grid edit/remark (${dirtyCount > 1 ? 's' : ''}). They are backed up in session storage and will be safely restored after re-authentication.`,
                  `በሰንጠረዡ ውስጥ ${dirtyCount} ያልተቀመጡ ለውጦች/ምርመራዎች አሉ። በደህና ተቀምጠዋል እና እንደገና ሲገቡ ይመለሳሉ።`,
                )}
              </p>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onLogOut}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <LogOut className="h-3.5 w-3.5" />
            {lab('Log Out Now', 'አሁን ይውጡ')}
          </button>
          {!isWorkdayExpiring && (
            <button
              type="button"
              onClick={onStaySignedIn}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#0f766e] text-xs font-semibold text-white shadow-sm hover:bg-[#0c645e] transition"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {lab('Stay Signed In', 'እንደገቡ ይቆዩ')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
