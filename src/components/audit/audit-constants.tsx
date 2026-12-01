import React from 'react'
import {
  Activity,
  CheckCircle2,
  History,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  PencilLine,
  PlusCircle,
  ShieldAlert,
  Trash2,
  Undo2,
  UserCog,
} from 'lucide-react'
import { formatCalendarDate } from '@/lib/ethiopian'
import { translate, weekMark } from '@/i18n'
import type { Locale } from '@/i18n'
import type { AuditEntry } from '@/lib/types'

export type Lab = (english: string, amharic?: string) => string

export const ACTION_VERB: Record<string, (lab: Lab) => string> = {
  CREATE: (lab) => lab('created', 'ፈጠረ'),
  UPDATE: (lab) => lab('updated', 'ቀይሯል'),
  DELETE: (lab) => lab('deleted', 'አጠፋ'),
  LOGIN: (lab) => lab('signed in', 'ገባ'),
  LOGOUT: (lab) => lab('signed out', 'ወጣ'),
  LOGIN_FAILED: (lab) => lab('failed to sign in', 'መግባት አልቻለም'),
  LOGIN_LOCKED: (lab) => lab('was locked out', 'መቆለፍ ላይ ደርሷል'),
  SUBMIT: (lab) => lab('submitted', 'አስረከበ'),
  APPROVE: (lab) => lab('approved', 'አጸደቀ'),
  REJECT: (lab) => lab('returned', 'መለሰ'),
  LOCK: (lab) => lab('locked', 'ቆለፈ'),
  EDIT_PAST: (lab) => lab('corrected', 'አስተካከለ'),
  PERMISSION: (lab) => lab('changed the permissions of', 'የፈቃድ ህጎችን ቀይሯል'),
  ASSIGN: (lab) => lab('changed the access of', 'መዳረሻን ቀይሯል'),
  ACTIVATE: (lab) => lab('opened for reporting', 'ለሪፖርት ከፍቷል'),
  UNLOCK: (lab) => lab('unlocked', 'መቆለፍ ከፈተ'),
}

export const ACTION_TONE: Record<string, string> = {
  CREATE: 'is-teal',
  UPDATE: 'is-amber',
  DELETE: 'is-rose',
  LOGIN: 'is-blue',
  LOGOUT: 'is-slate',
  LOGIN_FAILED: 'is-rose',
  LOGIN_LOCKED: 'is-rose',
  SUBMIT: 'is-blue',
  APPROVE: 'is-teal',
  REJECT: 'is-amber',
  LOCK: 'is-slate',
  EDIT_PAST: 'is-amber',
  PERMISSION: 'is-violet',
  ASSIGN: 'is-violet',
  ACTIVATE: 'is-teal',
  UNLOCK: 'is-teal',
}

export const RESOURCE_LABEL: Record<string, string> = {
  SESSION: 'session',
  PLAN: 'the action plan',
  WEEKLY_ACTUAL: 'weekly actuals',
  APPROVAL: 'an approval',
  ORG_STRUCTURE: 'the organization structure',
  ROLE_PERMISSION: 'roles & access',
  SUMMARY_REPORT: 'a report',
  DETAILED_RECORD: 'a record',
  AUDIT_LOG: 'the audit log',
  PLANNING_CALENDAR: 'the planning calendar',
}

export const FILTER_GROUPS = [
  { label: 'Everything', value: 'ALL' },
  { label: 'Sign-ins', value: 'LOGIN,LOGIN_FAILED,LOGIN_LOCKED,LOGOUT' },
  { label: 'Creates', value: 'CREATE' },
  { label: 'Updates', value: 'UPDATE' },
  { label: 'Deletes', value: 'DELETE' },
  { label: 'Weekly cycle', value: 'SUBMIT,APPROVE,REJECT,LOCK' },
  { label: 'Past-week corrections', value: 'EDIT_PAST' },
  { label: 'Access changes', value: 'PERMISSION,ASSIGN,UNLOCK' },
]

export const GLOSSARY: { action: string; text: string }[] = [
  { action: 'CREATE', text: 'A new record was added: an office, a role, a goal, an action, a fiscal year or a quarter.' },
  { action: 'UPDATE', text: 'An existing record was changed. Open the row to see each field with its old and new value.' },
  { action: 'DELETE', text: 'Something was removed. The row keeps a copy of the record as it stood, so the trail stays readable.' },
  { action: 'SUBMIT', text: 'An office sent its weekly numbers for review.' },
  { action: 'APPROVE', text: 'A reviewer accepted a submission and locked those numbers.' },
  { action: 'REJECT', text: 'A reviewer returned a submission with a reason; the office can edit it again.' },
  { action: 'LOCK', text: 'A week was closed, locked, or its opening/closing dates were moved.' },
  { action: 'EDIT_PAST', text: 'Someone holding “Edit past weeks” corrected a week that was already closed.' },
  { action: 'PERMISSION', text: 'The rules of a role changed: each grant and each revoke is listed.' },
  { action: 'ASSIGN', text: 'A person was given a different role or a different office/cluster scope.' },
  { action: 'UNLOCK', text: 'An administrator cleared a wrong-password lock so the account can sign in again.' },
  { action: 'ACTIVATE', text: 'A quarter was opened for reporting: the dashboard, the weekly grid and the approvals queue moved to it.' },
  { action: 'LOGIN', text: 'Someone signed in successfully.' },
  { action: 'LOGIN_FAILED', text: 'A sign-in attempt was rejected. Several in a row are worth a look.' },
  { action: 'LOGIN_LOCKED', text: 'Too many wrong passwords: the account stopped accepting attempts for a while.' },
]

export function iconFor(action: string) {
  if (action === 'LOGIN') return <LogIn size={15} />
  if (action === 'LOGOUT') return <LogOut size={15} />
  if (action === 'LOGIN_FAILED') return <ShieldAlert size={15} />
  if (action === 'CREATE') return <PlusCircle size={15} />
  if (action === 'UPDATE') return <PencilLine size={15} />
  if (action === 'DELETE') return <Trash2 size={15} />
  if (action === 'APPROVE') return <CheckCircle2 size={15} />
  if (action === 'REJECT') return <Undo2 size={15} />
  if (action === 'LOCK') return <Lock size={15} />
  if (action === 'EDIT_PAST') return <History size={15} />
  if (action === 'PERMISSION') return <KeyRound size={15} />
  if (action === 'ASSIGN') return <UserCog size={15} />
  return <Activity size={15} />
}

export function relative(iso: string, locale: Locale): string {
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return '—'
  const minutes = Math.round((Date.now() - then) / 60_000)
  if (minutes < 1) return translate(locale, 'just now', 'አሁን')
  if (minutes < 60) return translate(locale, `${minutes}m ago`, `ከ${minutes} ደቂቃ በፊት`)
  const hours = Math.round(minutes / 60)
  if (hours < 24) return translate(locale, `${hours}h ago`, `ከ${hours} ሰዓት በፊት`)
  const days = Math.round(hours / 24)
  if (days < 7) return translate(locale, `${days}d ago`, `ከ${days} ቀን በፊት`)
  return formatCalendarDate(iso, locale)
}

export function dayLabel(iso: string, locale: Locale): string {
  const date = new Date(iso)
  const today = new Date()
  const key = (value: Date) => `${value.getFullYear()}-${value.getMonth()}-${value.getDate()}`
  const yesterday = new Date(today.getTime() - 86_400_000)
  if (key(date) === key(today)) return translate(locale, 'Today', 'ዛሬ')
  if (key(date) === key(yesterday)) return translate(locale, 'Yesterday', 'ትናንት')
  return formatCalendarDate(date, locale, { weekday: true })
}

export function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export function verbFor(action: string, lab: Lab): string {
  return ACTION_VERB[action]?.(lab) ?? action.toLowerCase()
}

export const KIND_NOUN: Record<string, (lab: Lab) => string> = {
  user: (lab) => lab('a user account', 'የተጠቃሚ አካውንት'),
  role: (lab) => lab('a role', 'ሚና'),
  language: (lab) => lab('a language', 'ቋንቋ'),
  translation: (lab) => lab('a translation', 'ትርጉም'),
  metric: (lab) => lab('a metric', 'መለኪያ'),
  subcity: (lab) => lab('a sub-city', 'ክፍለ ከተማ'),
  cluster: (lab) => lab('a cluster', 'ክላስተር'),
  office: (lab) => lab('an office', 'ጽ/ቤት'),
  goal: (lab) => lab('an outcome', 'ውጤት'),
  action: (lab) => lab('an action', 'ተግባር'),
  week: (lab) => lab('a reporting week', 'የሪፖርት ሳምንት'),
  thresholds: (lab) => lab('the status thresholds', 'የሁኔታ ገደቦች'),
  quarter: (lab) => lab('a quarter', 'ሩብ ዓመት'),
  year: (lab) => lab('a fiscal year', 'የበጀት ዓመት'),
  settings: (lab) => lab('the calendar rules', 'የቀን መቁጠሪያ ህጎች'),
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function subjectOf(entry: AuditEntry): string {
  const payload = entry.payload ?? {}
  const kind = text(payload.kind)
  if (kind === 'translation') {
    return [text(payload.table), text(payload.column)].filter(Boolean).join('.')
  }
  const after = isRecord(payload.after) ? payload.after : {}
  const before = isRecord(payload.before) ? payload.before : {}
  for (const key of ['title', 'name', 'label']) {
    const named = text(after[key]) || text(before[key])
    if (named) return named
  }
  for (const key of ['target', 'action', 'role', 'goal', 'username', 'code', 'office']) {
    const named = text(payload[key])
    if (named) return named
  }
  return ''
}

export function describe(entry: AuditEntry, locale: Locale, lab: Lab): { verb: string; subject: string } {
  const payload = entry.payload ?? {}
  const kind = text(payload.kind)
  const week = typeof payload.week === 'number' ? weekMark(locale, payload.week) : ''
  const named = subjectOf(entry)
  const verb = verbFor(entry.action, lab)

  if (entry.resource === 'SESSION') {
    return { verb, subject: entry.actor ? '' : text(payload.username) }
  }
  if (entry.action === 'SUBMIT') {
    return { verb, subject: [text(payload.office), week].filter(Boolean).join(' · ') || named }
  }
  if (entry.action === 'APPROVE' || entry.action === 'REJECT' || entry.action === 'EDIT_PAST') {
    return { verb, subject: [named, week].filter(Boolean).join(' · ') }
  }
  if (entry.action === 'LOCK' && kind === 'week') {
    const was = isRecord(payload.before) ? payload.before : {}
    const now = isRecord(payload.after) ? payload.after : {}
    const dateMoved = ['starts_on', 'ends_on', 'deadline'].some((key) => was[key] !== now[key])
    let moved = verbFor(entry.action, lab)
    if (was.is_locked !== now.is_locked) {
      moved = now.is_locked ? lab('locked', 'ቆለፈ') : lab('reopened', 'እንደገና ከፈተ')
    } else if (was.is_closed !== now.is_closed) {
      moved = now.is_closed ? lab('closed', 'ዘጋ') : lab('reopened', 'እንደገና ከፈተ')
    } else if (dateMoved) {
      moved = lab('changed the dates of', 'ቀኖቹን ቀይሯል')
    }
    return { verb: moved, subject: week || named }
  }
  if (entry.resource === 'PLANNING_CALENDAR') {
    const after = isRecord(payload.after) ? payload.after : {}
    const label = text(after.label)
    const noun =
      kind === 'settings'
        ? lab('the calendar rules', 'የቀን መቁጠሪያ ህጎች')
        : label || (kind === 'year' ? lab('a fiscal year', 'የበጀት ዓመት') : lab('a quarter', 'ሩብ ዓመት'))
    return { verb, subject: noun }
  }
  const noun = KIND_NOUN[kind]
  return {
    verb,
    subject: named || (noun ? noun(lab) : (RESOURCE_LABEL[entry.resource] ?? (entry.resource ?? '').toLowerCase())),
  }
}

export const FIELD_LABEL: Record<string, (lab: Lab) => string> = {
  name: (lab) => lab('Name', 'ስም'),
  name_am: (lab) => lab('Amharic name', 'የአማርኛ ስም'),
  initials: (lab) => lab('Initials', 'የመጀመሪያ ፊደላት'),
  description: (lab) => lab('Description', 'መግለጫ'),
  rules: (lab) => lab('Permission rules', 'የፈቃድ ህጎች'),
  members: (lab) => lab('Members', 'አባላት'),
  username: (lab) => lab('Username', 'የመግቢያ ስም'),
  email: (lab) => lab('Email', 'ኢሜይል'),
  active: (lab) => lab('Active', 'ንቁ'),
  access: (lab) => lab('Access', 'መዳረሻ'),
  password_changed: (lab) => lab('Password replaced', 'የይለፍ ቃል ተቀይሯል'),
  office: (lab) => lab('Office', 'ጽ/ቤት'),
  subcity: (lab) => lab('Sub-city', 'ክፍለ ከተማ'),
  cluster: (lab) => lab('Cluster', 'ክላስተር'),
  code: (lab) => lab('Code', 'ኮድ'),
  goal: (lab) => lab('Outcome', 'ውጤት'),
  goal_am: (lab) => lab('Amharic outcome', 'የአማርኛ ውጤት'),
  action: (lab) => lab('Action', 'ተግባር'),
  action_am: (lab) => lab('Amharic action', 'የአማርኛ ተግባር'),
  target: (lab) => lab('Target', 'ዒላማ'),
  unit: (lab) => lab('Unit', 'መለኪያ'),
  actual: (lab) => lab('Actual', 'የተከናወነ'),
  remark: (lab) => lab('Note', 'ማስታወሻ'),
  status: (lab) => lab('Status', 'ሁኔታ'),
  locked: (lab) => lab('Locked', 'ተቆልፏል'),
  closed: (lab) => lab('Closed', 'ተዘግቷል'),
  starts_on: (lab) => lab('Opens on', 'የሚከፈትበት ቀን'),
  ends_on: (lab) => lab('Closes on', 'የሚዘጋበት ቀን'),
  deadline: (lab) => lab('Deadline', 'የማስረከቢያ ቀን'),
}
