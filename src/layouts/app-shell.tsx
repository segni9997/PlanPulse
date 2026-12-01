
import { Toaster } from 'sonner'
import { availableLanguages, formatCycleSubtitle, isAmharic, localizedText, makeLab, normalizeLocale, translate } from '@/i18n'
import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  Bell,
  ChevronRight,
  Command,
  LogOut,
  Search,
  ShieldCheck,
} from 'lucide-react'
import { CommandPalette } from '@/components/shell/command-palette'
import { LoginView } from '@/pages/login-page'
import { WorkspaceProvider, useWorkspace } from '@/components/workspace-provider'
import { readPreferences, writePreferences, type Locale, type Section } from '@/lib/preferences'
import { NAV_ITEMS, SECTION_LABEL } from '@/routes/nav-config'
import { PageRouter } from '@/routes/page-router'

/** Languages offered by the switcher, taken from the API registry at boot. */

export function PlanningDashboard() {
  return (
    <WorkspaceProvider>
      <Toaster position="bottom-right" richColors closeButton />
      <Shell />
    </WorkspaceProvider>
  )
}

function Shell() {
  const { mode, loading, bootstrap, overview, pendingApprovals, toast, notify, setFilters, can, signOut } = useWorkspace()
  const [section, setSection] = useState<Section>('overview')
  const [locale, setLocale] = useState<Locale>('am')
  const [paletteOpen, setPaletteOpen] = useState(false)

  // A reload resumes the page and language the user last had. Applied from an
  // effect so the first render still matches the server HTML.
  useEffect(() => {
    const preferences = readPreferences()
    setSection(preferences.section)
    setLocale(preferences.locale)
  }, [])

  const pendingCount = pendingApprovals
  const user = bootstrap?.user
  const firstName = user?.name?.split(' ')[0] ?? 'there'
  const lab = makeLab(locale)

  // A language added in the Languages tab appears in the switcher on the next
  // bootstrap; the static registry only covers the first cold start.
  const languageOptions = useMemo(
    () => availableLanguages(bootstrap?.languages),
    [bootstrap?.languages],
  )

  // Only the pages the role actually grants are rendered or listed.
  const navItems = useMemo(() => NAV_ITEMS.filter((item) => can(item.resource, ...item.actions)), [can])
  const activeSection = navItems.some((item) => item.id === section) ? section : navItems[0]?.id ?? section
  const canOpenAccess = navItems.some((item) => item.id === 'access')

  // The sub-city the account works in: pinned accounts carry their own, and a
  // single-container workspace needs no picker to be unambiguous.
  const activeSubcity = useMemo(() => {
    const list = bootstrap?.subcities ?? []
    const pinned = bootstrap?.user.subcity_id ?? null
    if (pinned) return list.find((subcity) => subcity.id === pinned) ?? null
    return list.length === 1 ? list[0] : null
  }, [bootstrap])
  const subcityName = activeSubcity
    ? localizedText(activeSubcity.translations, 'name', locale, activeSubcity.name, activeSubcity.name_am)
    : null

  // Localized user role
  const userRoleName = user?.roles[0]
  const matchedRole = bootstrap?.roles.find((r) => r.name === userRoleName)
  const localizedRole = matchedRole
    ? localizedText(matchedRole.translations, 'name', locale, matchedRole.name, matchedRole.name_am)
    : (userRoleName ? translate(locale, userRoleName) : lab('No role', 'ሚና የለም'))

  // Persist what is actually on screen: if a role loses a page, the stored
  // value heals to the page the shell falls back to.
  useEffect(() => {
    if (mode !== 'live') return
    writePreferences({ section: activeSection, locale })
  }, [mode, activeSection, locale])

  // The document language follows the switcher so screen readers, spellcheck
  // and font fallbacks all see the language that is actually on screen.
  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setPaletteOpen((current) => !current)
      }
      if (event.key === '/' && !paletteOpen) {
        const target = event.target as HTMLElement | null
        if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
        event.preventDefault()
        setPaletteOpen(true)
      }
      if (event.key === 'Escape') setPaletteOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [paletteOpen])

  function navigate(next: Section) {
    // A page that the role does not grant has no view to show.
    if (!navItems.some((item) => item.id === next)) {
      notify('That page is not granted to your role.')
      return
    }
    setSection(next)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  if (mode === 'booting') {
    return (
      <div className="hx-boot">
        <Activity size={22} />
        <div>
          <strong>{lab('Restoring your session…', 'ክፍለ ጊዜዎን በመመለስ ላይ…')}</strong>
          <span>{lab('Checking the token against the API.', 'ቶከኑን ከAPI ጋር በማረጋገጥ ላይ።')}</span>
        </div>
      </div>
    )
  }

  // The product starts here: no workspace is rendered without a session.
  if (mode === 'login' || !user) return <LoginView locale={locale} onLocaleChange={setLocale} languages={languageOptions} />

  return (
    <div className={`app-shell ${isAmharic(locale) ? 'amharic' : ''}`} lang={locale} dir="ltr">
      <aside className="sidebar">
        <a className="brand" href="#overview" aria-label="PlanPulse">
           <img src="/pulpulsesvg.svg" alt="PlanPulse" width={50}  height={50} />
          <span className="brand-copy">
            <b>PlanPulse</b>
            <small>{lab('Planning workspace', 'የእቅድ መስሪያ ቦታ')}</small>
          </span>
        </a>

        <div className="org-switch">
          {/* Commented out Regional Planning Bureau as requested */}
          {/* <div className="org-avatar">R</div>
          <div className="org-label">
            <b>{bootstrap?.tenant.name ?? 'Regional Planning Bureau'}</b>
            <span title={bootstrap?.quarter.cycle_label ?? undefined}>
              {subcityName ?? bootstrap?.quarter.cycle_label ?? '90-day cycle'}
            </span>
          </div> */}
          <div className="org-label" style={{ padding: '2px 0' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main, #e2e8f0)', display: 'block', lineHeight: 1.35 }}>
              {formatCycleSubtitle(bootstrap?.quarter, bootstrap?.fiscal_year, locale)}
            </span>
            {subcityName && <small style={{ display: 'block', opacity: 0.75, marginTop: '2px' }}>{subcityName}</small>}
          </div>
        </div>

        <p className="nav-label">{lab('WORKSPACE', 'የስራ ቦታ')}</p>
        <nav className="main-nav" aria-label={lab('Workspace sections', 'የስራ ቦታ ክፍሎች')}>
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => navigate(item.id)}
              className={`nav-item ${activeSection === item.id ? 'active' : ''}`}
              aria-current={activeSection === item.id ? 'page' : undefined}
            >
              {item.icon}
              <span>{lab(item.label, item.labelAm)}</span>
              {item.id === 'approvals' && pendingCount > 0 && <b className="hx-nav-badge">{pendingCount}</b>}
              {activeSection === item.id && <span className="nav-active-dot" />}
            </button>
          ))}
          {!navItems.length && <p className="hx-nav-empty">{lab('No pages are granted to this account yet.', 'ለዚህ መለያ እስካሁን ምንም ገጽ አልተሰጠም።')}</p>}
        </nav>

        {/* <div className={`hx-connection ${mode === 'live' ? 'is-live' : ''}`}>
          {mode === 'live' ? <Wifi size={15} /> : <WifiOff size={15} />}
          <div>
            <strong>{mode === 'live' ? 'Live API' : 'Connecting…'}</strong>
            <span>{mode === 'live' ? 'Django · PostgreSQL' : 'Waiting for the API'}</span>
          </div>
          {canOpenAccess && (
            <button onClick={() => navigate('access')} aria-label={lab('Roles and access', 'ሚና እና ፈቃድ')}>
              <ChevronRight size={14} />
            </button>
          )}
        </div> */}

        <div className="sidebar-bottom">
          <button className="profile" onClick={() => (canOpenAccess ? navigate('access') : notify(lab(`Signed in as ${user.name} · ${localizedRole}`, `እንደ ${user.name} · ${localizedRole} ገብተዋል`)))}>
            <div className="profile-avatar">{user.initials}</div>
            <div className="profile-copy">
              <b>{user.name}</b>
              <small>{localizedRole}</small>
            </div>
            <ChevronRight size={16} />
          </button>
          <button className="hx-side-signout" onClick={signOut} title={lab('Sign out', 'ውውጣ')} aria-label={lab('Sign out', 'ውውጣ')}>
            <LogOut size={15} />
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            {/* Commented out Regional Planning Bureau / tenant label */}
            {/* <span>{bootstrap?.tenant.name ?? 'Workspace'}</span> */}
            {subcityName && (
              <>
                <span>{subcityName}</span>
                <ChevronRight size={14} />
              </>
            )}
            <strong>{lab(SECTION_LABEL[activeSection], NAV_ITEMS.find((item) => item.id === activeSection)?.labelAm ?? '')}</strong>
          </div>
          <div className="top-actions">
            <button className="hx-search-trigger" onClick={() => setPaletteOpen(true)}>
              <Search size={16} />
              <span>{lab('Search actions, offices…', 'ተግባራትን ይፈልጉ…')}</span>
              <kbd>
                <Command size={11} />K
              </kbd>
            </button>
            <button className="icon-button" aria-label={lab(`${pendingCount} waiting approvals`, `${pendingCount} በመጠባበቅ ላይ ያሉ ማጽደቆች`)} onClick={() => navigate('approvals')}>
              <Bell size={18} />
              {pendingCount > 0 && <i className="notification-dot" />}
            </button>
            <label className="language-switch" title={lab('Language', 'ቋንቋ')}>
              <select
                value={locale}
                onChange={(event) => setLocale(normalizeLocale(event.target.value, bootstrap?.languages))}
                aria-label={lab('Language', 'ቋንቋ')}
              >
                {languageOptions.map((language) => (
                  <option key={language.code} value={language.code}>
                    {language.native}
                  </option>
                ))}
              </select>
            </label>
            <button className="top-avatar" onClick={() => (canOpenAccess ? navigate('access') : notify(user.name))} aria-label={lab('Account', 'መለያ')}>
              {user.initials}
            </button>
          </div>
        </header>

        <div className="page-wrap">
          {loading || !bootstrap ? (
            <div className="hx-loading">
              <Activity size={20} />
              <span>{lab('Loading the workspace…', 'የስራ ቦታው በመጫን ላይ…')}</span>
            </div>
          ) : (
            <PageRouter
              section={activeSection}
              locale={locale}
              firstName={firstName}
              hasGrantedPages={navItems.length > 0}
              onNavigate={navigate}
              onFocusWeek={(week) => {
                setFilters({})
                void week
                navigate('execution')
              }}
            />
          )}
          <div className="footer-note">
            {/* {mode === 'live'
              ? lab('Connected to the Django API', 'ከDjango API ጋር ተገናኝቷል')
              : lab('Connecting to the API…', 'ከAPI ጋር በመገናኘት ላይ…')} */}
            <span className="footer-separator">·</span>
            {overview
              ? lab(
                  `Updated ${new Date(overview.generated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
                  `የተሻሻለው ${new Date(overview.generated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
                )
              : lab('Not synced yet', 'እስካሁን አልተመሳሰለም')}
          </div>
        </div>
      </main>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} onNavigate={navigate} locale={locale} />

      {toast && (
        <div className="toast" role="status">
          <span className="toast-check">✓</span>
          {toast}
          <button aria-label={lab('Dismiss', 'ዝጋ')} onClick={() => notify('')}>
            ×
          </button>
        </div>
      )}
    </div>
  )
}
