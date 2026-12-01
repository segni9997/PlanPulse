import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  Download,
  Gauge,
  Sparkles,
  Target,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useWorkspace } from '@/components/workspace-provider'
import {
  formatFiscalYear,
  formatQuarterWeekSummary,
  formatTimeGreeting,
  localizedGroup,
  localizedText,
  makeLab,
  weekMark,
} from '@/i18n'
import type { Locale } from '@/i18n'
import { fmt, rowAttainment } from '@/lib/format'
import type { Section } from '@/lib/preferences'

export function OverviewPage({
  locale,
  firstName,
  onNavigate,
  onFocusWeek,
}: {
  locale: Locale
  firstName: string
  onNavigate: (section: Section) => void
  onFocusWeek: (week: number) => void
}) {
  const { overview, rows, approvals, exportReport, bootstrap } = useWorkspace()
  const lab = makeLab(locale)
  const [showAllClusters, setShowAllClusters] = useState(false)
  // Hooks before any early return: the panel mounts before the overview arrives.
  const lagging = useMemo(
    () => [...rows].sort((a, b) => rowAttainment(a) - rowAttainment(b)).slice(0, 4),
    [rows],
  )
  if (!overview) return null

  const elapsed = overview.current_week
  const decisions = approvals.filter((item) => item.status !== 'PENDING').slice(0, 4)
  const states = overview.goal_states
  const stateTotal = Math.max(states.on_track + states.at_risk + states.lagging, 1)

  return (
    <section className="hx-section">
      <div className="hx-hero">
        <div>
          <div className="hx-eyebrow">
            {formatQuarterWeekSummary(overview.quarter, elapsed, overview.quarter.weeks, locale)}
          </div>
          <h1>{formatTimeGreeting(firstName, locale)}</h1>
          <p>
            {lab(
              `${overview.pending_approvals} submissions await review and ${overview.active_actions} actions are running across ${overview.offices} offices.`,
              `${overview.pending_approvals} ማስረከቦች ግምገማ ይጠብቃሉ፤ ${overview.active_actions} ተግባራት በ${overview.offices} ጽ/ቤቶች እየተከናወኑ ነው።`,
            )}
          </p>
        </div>
        <div className="hx-head-actions">
          <button className="hx-btn hx-btn-ghost" onClick={() => exportReport('csv', locale)}>
            <Download size={15} /> {lab('Export CSV', 'CSV አውርድ')}
          </button>
          <button className="hx-btn hx-btn-primary" onClick={() => onNavigate('execution')}>
            <ArrowRight size={15} /> {lab('Continue execution', 'አፈጻጸሙን ቀጥል')}
          </button>
        </div>
      </div>

      <div className="hx-kpi-grid">
        <article className="hx-kpi">
          <div className="hx-kpi-head">
            <span className="hx-kpi-icon is-teal">
              <Gauge size={17} />
            </span>
            <span className={`hx-pill ${overview.completion >= overview.ideal_completion ? 'is-approved' : 'is-pending'}`}>
              {overview.completion >= overview.ideal_completion ? lab('On pace', 'በፍጥነት ላይ') : lab('Behind pace', 'ከፍጥነት ወደኋላ')}
            </span>
          </div>
          <p>{lab('Quarter completion', 'የሩብ ዓመት ማጠናቀቅ')}</p>
          <strong>{fmt(overview.completion)}%</strong>
          <small>
            {lab('Ideal pace', 'ተገቢ ፍጥነት')} {fmt(overview.ideal_completion)}% · {lab('week', 'ሳምንት')} {elapsed}/{overview.quarter.weeks}
          </small>
          <div className="hx-mini-track">
            <span className="is-actual" style={{ width: `${Math.min(overview.completion, 100)}%` }} />
            <i style={{ left: `${Math.min(overview.ideal_completion, 100)}%` }} />
          </div>
        </article>

        <article className="hx-kpi">
          <div className="hx-kpi-head">
            <span className="hx-kpi-icon is-blue">
              <CheckCircle2 size={17} />
            </span>
            <span className="hx-pill is-pending">
              {lab(`${overview.pending_approvals} waiting`, `${overview.pending_approvals} በመጠባበቅ ላይ`)}
            </span>
          </div>
          <p>{lab('Submissions to review', 'ለግምገማ የቀረቡ')}</p>
          <strong>{overview.pending_approvals}</strong>
          <small>
            {lab(
              `${overview.weekly_updates} weekly records in this cycle`,
              `${overview.weekly_updates} ሳምንታዊ መዝገቦች በዚህ ዑደት`,
            )}
          </small>
          <button className="hx-kpi-link" onClick={() => onNavigate('approvals')}>
            {lab('Open the queue', 'ወረፋውን ክፈት')} <ChevronRight size={13} />
          </button>
        </article>

        <article className="hx-kpi">
          <div className="hx-kpi-head">
            <span className="hx-kpi-icon is-amber">
              <Target size={17} />
            </span>
            <span className="hx-pill">{lab(`${overview.active_goals} goals`, `${overview.active_goals} ግቦች`)}</span>
          </div>
          <p>{lab('Active actions', 'ንቁ ተግባራት')}</p>
          <strong>{overview.active_actions}</strong>
          <small>
            {lab(
              `${overview.clusters} clusters · ${overview.offices} offices in view`,
              `${overview.clusters} ክላስተሮች · ${overview.offices} ጽ/ቤቶች በእይታ`,
            )}
          </small>
          <button className="hx-kpi-link" onClick={() => onNavigate('execution')}>
            {lab('Open the grid', 'ፍርግርጉን ክፈት')} <ChevronRight size={13} />
          </button>
        </article>

        <article className="hx-kpi">
          <div className="hx-kpi-head">
            <span className="hx-kpi-icon is-violet">
              <CircleAlert size={17} />
            </span>
            <span className="hx-pill is-returned">{lab(`${states.lagging} lagging`, `${states.lagging} ወደኋላ`)}</span>
          </div>
          <p>{lab('Goal health', 'የግብ ሁኔታ')}</p>
          <strong>{states.on_track}</strong>
          <small>{lab(`of ${stateTotal} goals are on track this week`, `ከ${stateTotal} ግቦች በዚህ ሳምንት በትክክለኛ ሂደት ላይ ናቸው`)}</small>
          <div className="hx-stack">
            <span className="is-on" style={{ width: `${(states.on_track / stateTotal) * 100}%` }} />
            <span className="is-risk" style={{ width: `${(states.at_risk / stateTotal) * 100}%` }} />
            <span className="is-lag" style={{ width: `${(states.lagging / stateTotal) * 100}%` }} />
          </div>
        </article>
      </div>

      <div className="hx-overview-grid">
        <article className="hx-panel">
          <header className="hx-panel-head">
            <div>
              <h2>{lab('Completion trend', 'የአፈጻጸም አዝማሚያ')}</h2>
              <p>{lab('Cumulative attainment per week against the quarter target', 'በሳምንት የተከፋፈለ አፈጻጸም ከሩብ ዓመቱ ዒላማ አንጻር')}</p>
            </div>
            <span className="hx-pill">{overview.quarter.fiscal_year}</span>
          </header>
          <div className="hx-trend">
            <svg viewBox="0 0 480 140" preserveAspectRatio="none" role="img" aria-label={lab('Completion trend', 'የአፈጻጸም አዝማሚያ')}>
              <defs>
                <linearGradient id="hxArea" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="var(--hx-teal)" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="var(--hx-teal)" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[0, 25, 50, 75, 100].map((mark) => (
                <line key={mark} x1="0" x2="480" y1={132 - mark * 1.2} y2={132 - mark * 1.2} className="hx-gridline" />
              ))}
              <line x1="0" y1="132" x2="480" y2="12" className="hx-ideal-line" />
              <polyline
                className="hx-trend-line"
                points={overview.trend
                  .map((point, index) => `${(index / (overview.trend.length - 1)) * 480},${132 - Math.min(point.completion, 100) * 1.2}`)
                  .join(' ')}
              />
              <polygon
                className="hx-trend-area"
                points={`0,132 ${overview.trend
                  .map((point, index) => `${(index / (overview.trend.length - 1)) * 480},${132 - Math.min(point.completion, 100) * 1.2}`)
                  .join(' ')} 480,132`}
              />
            </svg>
            <div className="hx-trend-labels">
              <span>{weekMark(locale, 1)}</span>
              <span>{weekMark(locale, Math.round(overview.trend.length / 2))}</span>
              <span>{weekMark(locale, overview.trend.length)}</span>
            </div>
          </div>
          <div className="hx-legend-row">
            <span><i className="hx-line is-actual" /> {lab('Actual completion', 'ትክክለኛ አፈጻጸም')}</span>
            <span><i className="hx-line is-ideal" /> {lab('Ideal pace', 'ተገቢ ፍጥነት')}</span>
            <span className="hx-legend-value">
              {lab(`${fmt(overview.completion)}% of quarter target`, `ከሩብ ዓመት ዒላማ ${fmt(overview.completion)}%`)}
            </span>
          </div>
        </article>

        <article className="hx-panel">
          <header className="hx-panel-head">
            <div>
              <h2>{lab('Cluster progress', 'የክላስተር አፈጻጸም')}</h2>
              <p>{lab('Where the cycle is moving and where it is stuck', 'ዑደቱ የሚንቀሳቀስበትና የሚዘገይበት ቦታ')}</p>
            </div>
          </header>
          <ul className="hx-cluster-list">
            {(showAllClusters ? overview.cluster_progress : overview.cluster_progress.slice(0, 4)).map((cluster) => (
              <li key={cluster.id}>
                <i className={`hx-dot color-${cluster.color}`} />
                <div className="hx-cluster-copy">
                  <strong>{localizedText(cluster.translations, 'name', locale, cluster.name, cluster.name_am)}</strong>
                  <span>
                    {lab(
                      `${cluster.actions} actions · ${fmt(cluster.completion)}% complete`,
                      `${cluster.actions} ተግባራት · ${fmt(cluster.completion)}% ተጠናቅቋል`,
                    )}
                  </span>
                  <div className="hx-mini-track">
                    <span className={`is-${cluster.state === 'on_track' ? 'on' : cluster.state === 'at_risk' ? 'risk' : 'lag'}`} style={{ width: `${Math.min(cluster.completion, 100)}%` }} />
                  </div>
                </div>
                <span className={`hx-pill is-${cluster.state === 'on_track' ? 'approved' : cluster.state === 'at_risk' ? 'pending' : 'returned'}`}>
                  {cluster.state === 'on_track'
                    ? lab('On track', 'በትክክለኛ ሂደት')
                    : cluster.state === 'at_risk'
                      ? lab('At risk', 'አደጋ ላይ')
                      : lab('Lagging', 'ወደኋላ')}
                </span>
              </li>
            ))}
          </ul>
          {overview.cluster_progress.length > 4 && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
              <button
                type="button"
                className="hx-btn hx-btn-ghost"
                onClick={() => setShowAllClusters((prev) => !prev)}
              >
                {showAllClusters
                  ? lab('Show fewer', 'ያነሰ አሳይ')
                  : lab(
                      `Show all (${overview.cluster_progress.length})`,
                      `ሁሉንም አሳይ (${overview.cluster_progress.length})`,
                    )}
              </button>
            </div>
          )}
        </article>
      </div>

      <div className="hx-overview-grid">
        <article className="hx-panel">
          <header className="hx-panel-head">
            <div>
              <h2>{lab('Needs attention', 'ትኩረት የሚፈልጉ')}</h2>
              <p>
                {lab(
                  `Actions furthest behind the ideal pace at week ${elapsed}`,
                  `በሳምንት ${elapsed} ከተገቢው ፍጥነት በጣም የቀሩ ተግባራት`,
                )}
              </p>
            </div>
            <button className="hx-kpi-link" onClick={() => onNavigate('execution')}>
              {lab('Inspect', 'ተመልከት')} <ArrowRight size={13} />
            </button>
          </header>
          <ul className="hx-attention">
            {lagging.map((row) => (
              <li key={row.id}>
                <button onClick={() => onFocusWeek(elapsed)}>
                  <div>
                    <strong>{localizedText(row.translations?.action, 'title', locale, row.action, row.action_am)}</strong>
                    <span>
                      {localizedText(row.translations?.office, 'name', locale, row.office, row.office_am)} ·{' '}
                      {localizedText(row.translations?.cluster, 'name', locale, row.cluster, row.cluster_am)}
                    </span>
                  </div>
                  <span className={`hx-pill is-${rowAttainment(row) >= 90 ? 'approved' : rowAttainment(row) >= 60 ? 'pending' : 'returned'}`}>
                    {fmt(rowAttainment(row))}%
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </article>

        <article className="hx-panel">
          <header className="hx-panel-head">
            <div>
              <h2>{lab('Recent decisions', 'የቅርብ ጊዜ ውሳኔዎች')}</h2>
              <p>{lab('Audit trail of approvals and returns', 'የማጽደቅና የመመለስ ኦዲት መዝገብ')}</p>
            </div>
            <button className="hx-kpi-link" onClick={() => onNavigate('approvals')}>
              {lab('All', 'ሁሉም')} <ArrowRight size={13} />
            </button>
          </header>
          {decisions.length ? (
            <ul className="hx-decisions">
              {decisions.map((item) => (
                <li key={item.id}>
                  <span className={`hx-pill ${item.status === 'APPROVED' ? 'is-approved' : 'is-returned'}`}>
                    {item.status === 'APPROVED' ? lab('Approved', 'ጸድቋል') : lab('Returned', 'ተመላሽ')}
                  </span>
                  <div>
                    <strong>{localizedGroup(item.translations, 'action', 'title', locale, item.action, item.action_am)}</strong>
                    <span>
                      {localizedGroup(item.translations, 'office', 'name', locale, item.office)} ·{' '}
                      {weekMark(locale, item.week_sequence)} ·{' '}
                      {item.decided_by || bootstrap?.user.name}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="hx-empty-card is-compact">
              <Sparkles size={20} />
              <p>{lab('No decisions yet. Approved and returned submissions will be listed here.', 'እስካሁን ውሳኔ የለም። የጸደቁና የተመለሱ ጥያቄዎች እዚህ ይዘረዘራሉ።')}</p>
            </div>
          )}
        </article>
      </div>
    </section>
  )
}
