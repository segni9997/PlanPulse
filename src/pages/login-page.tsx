'use client'

/**
 * The first screen of the product.
 *
 * Nothing is rendered behind it: `WorkspaceProvider` stays in `login` until a
 * token exists, so every page is gated by a real session against Django.
 */

import { availableLanguages, isAmharic, makeLab, normalizeLocale, type LanguageInfo } from '@/i18n'
import type { Locale } from '@/i18n'
import type { RequestError } from '@/api/client'
import { clearSessionNotice, getSessionNotice, type SessionNotice } from '@/api/client'
import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  ShieldCheck,
  Target,
  Users,
} from 'lucide-react'
import { useWorkspace } from '@/components/workspace-provider'

const ACCOUNTS = {
  // admin: { username: 'admin', password: 'pass' },
  subcity: { username: 'ak_admin', password: 'segni1234' },
  central: { username: 'central_coord', password: 'pass' },
  cluster: { username: 'cluster_coord', password: 'pass' },
  office: { username: 'focal_person', password: 'pass' },
} as const

type Persona = keyof typeof ACCOUNTS

/**
 * What the form says after a rejected attempt.
 *
 * The API answers a wrong password with `attempts_left` and a locked account
 * with `locked` + `retry_after`, so the screen counts down instead of repeating
 * "check the credentials": the person knows how many tries are left and, once
 * locked, that only an administrator can let them straight back in.
 */
function failureCopy(cause: unknown, lab: (english: string, amharic?: string) => string): string {
  const error = cause as Partial<RequestError> | undefined
  const body = (error?.body ?? {}) as Record<string, unknown>

  if (body.locked === true) {
    const minutes = Number(body.retry_after)
    const wait =
      Number.isFinite(minutes) && minutes > 0
        ? `${lab('Try again in', 'እንደገና ይሞክሩ በ')} ${minutes} ${lab('minutes', 'ደቂቃ')}. `
        : ''
    return `${lab('This account is locked after too many wrong passwords.', 'ብዙ የተሳሳቱ መግቢያ ቃላት ስለተሞከሩ ይህ መለያ ተቆልፏል።')} ${wait}${lab('Ask an administrator to unlock it if you cannot wait.', 'መጠበቅ ካልቻሉ አስተዳዳሪው እንዲከፍተው ይጠይቁ።')}`
  }

  // `null` means the username is unknown, so there is no counter to report.
  if (body.attempts_left !== null && body.attempts_left !== undefined) {
    const left = Number(body.attempts_left)
    if (Number.isFinite(left)) {
      if (left === 1) {
        return `${lab('Wrong password.', 'የተሳሳተ መግቢያ ቃል።')} ${lab('1 attempt left before the account locks.', 'መቆለፉ ከመፈጸሙ በፊት 1 ሙከራ ቀርቷል።')}`
      }
      if (left > 1) {
        return `${lab('Wrong password.', 'የተሳሳተ መግቢያ ቃል።')} ${left} ${lab('attempts left before the account locks.', 'ሙከራዎች ከመቆለፉ በፊት ቀርተዋል።')}`
      }
    }
  }

  if (error?.status === 400) {
    return lab(
      'Check the username and password and try again.',
      'የተጠቃሚ ስሙንና የይለፍ ቃሉን ያረጋግጡና እንደገና ይሞክሩ።',
    )
  }

  return error?.message?.trim()
    ? error.message
    : lab(
        'Sign-in failed. Check the credentials and that the API is running.',
        'መግባት አልተቻለም። መለያዎቹንና API መስራቱን ያረጋግጡ።',
      )
}

const PERSONAS: { id: Persona; name: string; role: string; blurb: string }[] = [
  // { id: 'admin', name: 'System administrator', role: 'Super administrator', blurb: 'Every capability, plus role assignment' },
  { id: 'subcity', name: 'Addis Ketema Admin', role: 'Sub-city administrator', blurb: 'Full Addis Ketema sub-city access' },
  { id: 'central', name: 'Central Coordinator', role: 'Central coordinator', blurb: 'Plans, approvals and reports' },
  { id: 'cluster', name: 'Cluster Coordinator', role: 'Cluster coordinator', blurb: 'One cluster, its offices' },
  { id: 'office', name: 'Revenue Focal Person', role: 'Office focal person', blurb: 'Weekly actuals for one office' },
]

export function LoginView({
  locale,
  onLocaleChange,
  languages,
}: {
  locale: Locale
  onLocaleChange: (locale: string) => void
  languages?: LanguageInfo[]
}) {
  const { signIn, error } = useWorkspace()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [reveal, setReveal] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(error ?? '')
  const [sessionNotice, setSessionNotice] = useState<SessionNotice | null>(null)

  const lab = makeLab(locale)

  useEffect(() => {
    const notice = getSessionNotice()
    if (notice) {
      setSessionNotice(notice)
      clearSessionNotice()
    }
  }, [])

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!username.trim() || !password) {
      setMessage(lab('Enter your username and password.', 'የተጠቃሚ ስምና የይለፍ ቃል ያስገቡ።'))
      return
    }
    setBusy(true)
    setMessage('')
    try {
      await signIn(username.trim(), password)
    } catch (cause) {
      setMessage(failureCopy(cause, lab))
      setBusy(false)
    }
  }

  function fill(role: Persona) {
    setUsername(ACCOUNTS[role].username)
    setPassword(ACCOUNTS[role].password)
    setMessage('')
  }

  const langOptions = languages && languages.length ? languages : availableLanguages()

  return (
    <div className={`hx-login ${isAmharic(locale) ? 'amharic' : ''}`} lang={locale} dir="ltr">
      <section className="hx-login-brand">
        {/* <img className="hx-login-art" src="/pulpulsesvg.svg" alt="" aria-hidden="true" /> */}

        <label className="hx-login-lang" title={lab('Language', 'ቋንቋ')}>
          <select
            value={locale}
            onChange={(event) => onLocaleChange(normalizeLocale(event.target.value, langOptions))}
            aria-label={lab('Language', 'ቋንቋ')}
          >
            {langOptions.map((language) => (
              <option key={language.code} value={language.code}>
                {language.native}
              </option>
            ))}
          </select>
        </label>
        <img src="/pulpulsesvg.svg" alt="PlanPulse" width={50} height={50} />
        <div className="hx-login-copy">
          {/* Commented out Regional Planning Bureau as requested */}
          {/* <p className="hx-login-eyebrow">{lab('Regional Planning Bureau', 'የክልል ዕቅድ ቢሮ')}</p> */}
          <h1>
            PlanPulse
            <small>{lab('Planning & weekly execution', 'ዕቅድ እና ሳምንታዊ አፈጻጸም')}</small>
          </h1>
          <p className="hx-login-lede">
            {lab(
              'One workspace for the 90-day cycle: plans, weekly actuals, approvals and access — scoped by role, closed by the calendar.',
              'አንድ የስራ ቦታ ለ90 ቀን ዑደት፡ ዕቅዶች፣ ሳምንታዊ አፈጻጸም፣ ማጽደቅ እና ፈቃድ — በሚና የተወሰነ፣ በቀን መቁጠሪያ የሚዘጋ።',
            )}
          </p>
          <ul className="hx-login-points">
            <li>
              <ShieldCheck size={17} />
              <div>
                <strong>{lab('Permission-based pages', 'በፈቃድ ላይ የተመሰረቱ ገጾች')}</strong>
                <span>{lab('Every menu item is granted by a role rule, not by a flag.', 'እያንዳንዱ ምናሌ በሚና ደንብ ይሰጣል።')}</span>
              </div>
            </li>
            <li>
              <Target size={17} />
              <div>
                <strong>{lab('One open week at a time', 'በአንድ ጊዜ አንድ ክፍት ሳምንት')}</strong>
                <span>{lab('Weeks follow the months: 1–7, 8–14, 15–21, 22–30.', 'ሳምንታት ወራቱን ይከተላሉ፡ 1–7፣ 8–14፣ 15–21፣ 22–30።')}</span>
              </div>
            </li>
            <li>
              <Users size={17} />
              <div>
                <strong>{lab('Roles you can reshape', 'ሊቀየሩ የሚችሉ ሚናዎች')}</strong>
                <span>{lab('Scope each action to all clusters, a cluster or one office.', 'እያንዳንዱን ተግባር በሁሉም ክላስተር፣ በአንድ ክላስተር ወይም በአንድ ጽ/ቤት ይወስኑ።')}</span>
              </div>
            </li>
          </ul>
        </div>
        <p className="hx-login-foot">
          <LockKeyhole size={13} /> {lab('Token authenticated · Django + PostgreSQL', 'በቶከን የተረጋገጠ · Django + PostgreSQL')}
        </p>
      </section>

      <section className="hx-login-panel">
        {/* The mark, held back: it fills the right side without competing with the form. */}
        <form className="hx-login-card" onSubmit={submit} noValidate>
          <header>
            <div className="hx-login-brandline">
              <img src="/pulpulsesvg.svg" alt="" width={32} height={32} />
              <span>PlanPulse</span>
            </div>
            <h2>{lab('Sign in', 'ይግቡ')}</h2>
            <p>{lab('Use the account your administrator assigned to you.', 'አስተዳዳሪዎ የመደበልዎን መለያ ይጠቀሙ።')}</p>
          </header>

          <label className="hx-field">
            <span>{lab('Username', 'የተጠቃሚ ስም')}</span>
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              autoFocus
              placeholder="hana"
              disabled={busy}
            />
          </label>

          <label className="hx-field">
            <span>{lab('Password', 'የይለፍ ቃል')}</span>
            <div className="hx-field-secret">
              <input
                type={reveal ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                placeholder="••••••••"
                disabled={busy}
              />
              <button type="button" onClick={() => setReveal((current) => !current)} aria-label={reveal ? 'Hide password' : 'Show password'}>
                {reveal ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>

          {sessionNotice && (
            <p className="hx-login-error" role="status">
              {lab(sessionNotice.message, sessionNotice.messageAm)}
              {sessionNotice.hasDrafts && (
                <> {lab('Your unsaved grid edits are preserved and will be restored after sign-in.', 'ያልተቀመጡ የሰንጠረዥ ለውጦችዎ ተጠብቀዋል፤ ከገቡ በኋላ ይመለሳሉ።')}</>
              )}
            </p>
          )}

          {message && (
            <p className="hx-login-error" role="alert">
              {message}
            </p>
          )}

          <button className="hx-login-submit" type="submit" disabled={busy}>
            {busy ? <Loader2 size={16} className="hx-spin" /> : <LockKeyhole size={16} />}
            {busy ? lab('Signing in…', 'በመግባት ላይ…') : lab('Sign in', 'ይግቡ')}
            {!busy && <ArrowRight size={16} />}
          </button>

          <div className="hx-login-divider">
            <span>{lab('seed accounts', 'የናሙና መለያዎች')}</span>
          </div>

          <div className="hx-login-personas">
            <p>{lab('Demo accounts — click to fill', 'የናሙና መለያዎች — ለመሙላት ይጫኑ')}</p>
            <div>
              {PERSONAS.map((persona) => (
                <button
                  key={persona.id}
                  type="button"
                  onClick={() => fill(persona.id)}
                  title={persona.blurb}
                  className={username === ACCOUNTS[persona.id].username ? 'is-picked' : ''}
                >
                  <strong>{persona.role}</strong>
                  <code>{ACCOUNTS[persona.id].username}</code>
                </button>
              ))}
              </div>
          </div>
        </form>
      </section>
    </div>
  )
}
