import React from 'react'
import { makeLab } from '@/i18n'
import type { Locale } from '@/i18n'
import type { Bootstrap } from '@/lib/schemas'

export interface AccessHeroProps {
  locale: Locale
  bootstrap: Bootstrap
  isSuperAdmin: boolean
  grantedTotal: number
  actionTotal: number
  myCapabilities: number
  can: (resource: string, ...actions: string[]) => boolean
}

export function AccessHero({
  locale,
  bootstrap,
  isSuperAdmin,
  grantedTotal,
  actionTotal,
  myCapabilities,
  can,
}: AccessHeroProps) {
  const lab = makeLab(locale)

  return (
    <div className="hx-access-hero">
      <span className="hx-avatar is-xl">{bootstrap.user.initials}</span>
      <div className="hx-access-identity">
        <strong>
          {bootstrap.user.name}
          {isSuperAdmin && <em className="hx-super-tag">{lab('superuser', 'ልዩ ተጠቃሚ')}</em>}
        </strong>
        <small>{bootstrap.user.roles.join(' · ') || lab('No role', 'ሚና የለም')}</small>
        <span className="hx-access-scope">
          {bootstrap.user.office ?? lab('All offices', 'ሁሉም ጽ/ቤቶች')}
          <i>·</i>
          {bootstrap.user.scope.all_access
            ? lab('all clusters', 'ሁሉም ክላስተሮች')
            : `${bootstrap.user.scope.office_count ?? 0} ${lab('office(s)', 'ጽ/ቤት(ዎች)')}`}
        </span>
      </div>
      <dl className="hx-access-facts">
        <div>
          <dt>{lab('Cycle', 'ዑደት')}</dt>
          <dd>
            {bootstrap.quarter.label} · {bootstrap.quarter.weeks} {lab('weeks', 'ሳምንታት')}
          </dd>
        </div>
        <div>
          <dt>{lab('Rules granted', 'የተሰጡ ደንቦች')}</dt>
          <dd>
            {grantedTotal}
            <small> / {actionTotal}</small>
          </dd>
        </div>
        <div>
          <dt>{lab('Capabilities', 'ችሎታዎች')}</dt>
          <dd>{isSuperAdmin ? lab('All', 'ሁሉም') : myCapabilities}</dd>
        </div>
        <div>
          <dt>{lab('Approvals', 'ማጽደቅ')}</dt>
          <dd>{can('APPROVAL', 'APPROVE') ? lab('Can decide', 'ውሳኔ ይሰጣል') : lab('Not granted', 'አልተሰጠም')}</dd>
        </div>
        <div>
          <dt>{lab('Weekly input', 'ሳምንታዊ ምዝገባ')}</dt>
          <dd>{can('WEEKLY_ACTUAL', 'UPDATE', 'CREATE') ? lab('Enabled', 'ነቅቷል') : lab('Read only', 'ንባብ ብቻ')}</dd>
        </div>
      </dl>
    </div>
  )
}
