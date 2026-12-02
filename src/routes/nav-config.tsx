import React from 'react'
import {
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ClipboardList,
  FileUp,
  History,
  LayoutDashboard,
  MapPin,
  ShieldCheck,
  Target,
  TrendingUp,
} from 'lucide-react'
import type { Section } from '@/lib/preferences'

export interface NavItem {
  id: Section
  label: string
  labelAm: string
  icon: React.ReactNode
  /** The page only exists when the role grants this capability. */
  resource: string
  actions: string[]
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'overview',
    label: 'Overview',
    labelAm: 'አጠቃላይ እይታ',
    icon: <LayoutDashboard size={18} />,
    resource: 'PLAN',
    actions: ['VIEW', 'UPDATE', 'CREATE'],
  },
  {
    id: 'plan',
    label: '90-Day plan',
    labelAm: 'የ90 ቀናት እቅድ',
    icon: <ClipboardList size={18} />,
    resource: 'PLAN',
    actions: ['VIEW'],
  },
  {
    id: 'execution',
    label: 'Weekly execution',
    labelAm: 'ሳምንታዊ አፈጻጸም',
    icon: <Target size={18} />,
    resource: 'WEEKLY_ACTUAL',
    actions: ['VIEW', 'CREATE', 'UPDATE'],
  },
  {
    id: 'calendar',
    label: 'Reporting weeks',
    labelAm: 'የሪፖርት ሳምንታት',
    icon: <CalendarDays size={18} />,
    resource: 'PLAN',
    actions: ['VIEW', 'CREATE', 'UPDATE', 'LOCK'],
  },
  {
    id: 'quarters',
    label: 'Quarters & years',
    labelAm: 'ሩብ ዓመታት እና ዓመታት',
    icon: <CalendarRange size={18} />,
    resource: 'PLANNING_CALENDAR',
    actions: ['VIEW', 'CREATE', 'UPDATE', 'ACTIVATE'],
  },
  {
    id: 'historical',
    label: 'Historical data',
    labelAm: 'የቀደመ እቅድና ሪፖርት',
    icon: <FileUp size={18} />,
    resource: 'PLAN',
    actions: ['CREATE', 'UPDATE', 'VIEW'],
  },
  {
    id: 'approvals',
    label: 'Approvals',
    labelAm: 'ማጽደቅ',
    icon: <CheckCircle2 size={18} />,
    resource: 'APPROVAL',
    actions: ['VIEW_QUEUE'],
  },
  {
    id: 'reports',
    label: 'Reports',
    labelAm: 'ሪፖርቶች',
    icon: <TrendingUp size={18} />,
    resource: 'SUMMARY_REPORT',
    actions: ['VIEW'],
  },
  {
    id: 'access',
    label: 'Roles & access',
    labelAm: 'ሚና እና ፈቃድ',
    icon: <ShieldCheck size={18} />,
    resource: 'ROLE_PERMISSION',
    actions: ['VIEW'],
  },
  {
    id: 'audit',
    label: 'Audit log',
    labelAm: 'የምዝገባ መዝገብ',
    icon: <History size={18} />,
    resource: 'AUDIT_LOG',
    actions: ['VIEW'],
  },
]

export const SECTION_LABEL: Record<Section, string> = {
  overview: 'Overview',
  plan: '90-Day plan',
  execution: 'Weekly execution',
  calendar: 'Reporting weeks',
  quarters: 'Quarters & years',
  woredas: 'Woreda management',
  historical: 'Historical data',
  approvals: 'Approvals',
  reports: 'Reports',
  access: 'Roles & access',
  audit: 'Audit log',
}
