import React from 'react'
import type { Section, Locale } from '@/lib/preferences'
import { ShieldCheck } from 'lucide-react'
import { makeLab } from '@/i18n'
import { OverviewPage } from '@/pages/overview-page'
import { PlanExecutionView } from '@/pages/execution-page'
import { CalendarView } from '@/pages/calendar-page'
import { QuartersPage } from '@/pages/quarters-page'
import { ApprovalsView } from '@/pages/approvals-page'
import { ReportsPage } from '@/pages/reports-page'
import { AccessView } from '@/pages/access-page'
import { AuditView } from '@/pages/audit-page'
import { HistoricalDataPage } from '@/pages/historical-data-page'

export interface PageRouterProps {
  section: Section
  locale: Locale
  firstName: string
  hasGrantedPages: boolean
  onNavigate: (section: Section) => void
  onFocusWeek: (week: number) => void
}

export function PageRouter({
  section,
  locale,
  firstName,
  hasGrantedPages,
  onNavigate,
  onFocusWeek,
}: PageRouterProps) {
  const lab = makeLab(locale)

  if (!hasGrantedPages) {
    return (
      <div className="hx-empty-card">
        <ShieldCheck size={22} />
        <h2>{lab('No pages granted', 'ምንም ገጽ አልተሰጠም')}</h2>
        <p>
          {lab(
            'Your roles do not include a page yet. Ask a super administrator to assign a role with the capabilities you need.',
            'ሚናዎችዎ እስካሁን ገጽ አልያዙም። የሚያስፈልጉዎትን ችሎታዎች የያዘ ሚና እንዲመደብ ዋና አስተዳዳሪን ይጠይቁ።',
          )}
        </p>
      </div>
    )
  }

  switch (section) {
    case 'overview':
      return (
        <OverviewPage
          locale={locale}
          firstName={firstName}
          onNavigate={onNavigate}
          onFocusWeek={onFocusWeek}
        />
      )
    case 'plan':
      return <PlanExecutionView locale={locale} isPlanMode={true} />
    case 'execution':
      return <PlanExecutionView locale={locale} isPlanMode={false} />
    case 'calendar':
      return <CalendarView locale={locale} />
    case 'quarters':
      return <QuartersPage locale={locale} />
    case 'historical':
      return <HistoricalDataPage locale={locale} onNavigate={onNavigate} />
    case 'approvals':
      return <ApprovalsView locale={locale} />
    case 'reports':
      return <ReportsPage locale={locale} />
    case 'access':
      return <AccessView locale={locale} />
    case 'audit':
      return <AuditView locale={locale} />
    default:
      return <OverviewPage locale={locale} firstName={firstName} onNavigate={onNavigate} onFocusWeek={onFocusWeek} />
  }
}
