import { useEffect, useMemo, useState } from 'react'
import {
  Award,
  BarChart3,
  CheckCircle2,
  Presentation,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { useGetReportAnalyticsQuery } from '@/api/hadaf-api'
import { Pagination } from '@/components/ui/pagination'
import { makeLab } from '@/i18n'
import type { Locale } from '@/i18n'
import { fmt } from '@/lib/format'

type ExecTab = 'all' | 'framing' | 'clusters' | 'offices' | 'woredas' | 'actions'
const EXEC_PAGE_SIZE = 10

function bandColor(pctVal: number) {
  if (pctVal >= 90) return '#0f766e'
  if (pctVal >= 75) return '#d98b2b'
  return '#c9453a'
}

function bandBg(pctVal: number) {
  if (pctVal >= 90) return 'rgba(15, 118, 110, 0.12)'
  if (pctVal >= 75) return 'rgba(217, 139, 43, 0.14)'
  return 'rgba(201, 69, 58, 0.12)'
}

function ProgressTrack({ pctVal }: { pctVal: number }) {
  const clamped = Math.max(0, Math.min(pctVal, 100))
  const col = bandColor(pctVal)
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 140 }}>
      <div
        style={{
          position: 'relative',
          flex: 1,
          height: 10,
          borderRadius: 999,
          background: '#e2e8f0',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${clamped}%`,
            height: '100%',
            borderRadius: 999,
            background: col,
            transition: 'width 260ms ease',
          }}
        />
      </div>
      <strong style={{ fontSize: 12, color: col, minWidth: 46, textAlign: 'right' }}>
        {pctVal.toFixed(1)}%
      </strong>
    </div>
  )
}

export function ExecutiveReportView({
  locale,
  start,
  end,
  filterCluster,
  filterOffice,
  onExportPptx,
}: {
  locale: Locale
  start?: string
  end?: string
  filterCluster?: number | 'all'
  filterOffice?: number | 'all'
  onExportPptx: () => void
}) {
  const lab = makeLab(locale)
  const [activeTab, setActiveTab] = useState<ExecTab>('all')
  const [clusterPage, setClusterPage] = useState(1)
  const [officePage, setOfficePage] = useState(1)
  const [woredaPage, setWoredaPage] = useState(1)
  const [goalPage, setGoalPage] = useState(1)

  useEffect(() => {
    setClusterPage(1)
    setOfficePage(1)
    setWoredaPage(1)
    setGoalPage(1)
  }, [filterCluster, filterOffice, start, end])

  const clusterId = filterCluster && filterCluster !== 'all' ? filterCluster : undefined
  const officeId = filterOffice && filterOffice !== 'all' ? filterOffice : undefined
  const level: 'overall' | 'cluster' | 'office' = officeId ? 'office' : clusterId ? 'cluster' : 'overall'

  const { data, isLoading } = useGetReportAnalyticsQuery({
    level,
    cluster: clusterId,
    office: officeId,
    start: start || undefined,
    end: end || undefined,
  })

  const summary = data?.summary
  const clusters = data?.clusters ?? []
  const offices = data?.offices ?? []
  const goals = data?.goals ?? []
  const woredas = data?.woredas ?? []
  const trend = data?.trend ?? []
  const ai = data?.ai_insights

  const clusterOffset = (Math.min(clusterPage, Math.max(1, Math.ceil(clusters.length / EXEC_PAGE_SIZE))) - 1) * EXEC_PAGE_SIZE
  const pagedClusters = clusters.slice(clusterOffset, clusterOffset + EXEC_PAGE_SIZE)
  const officeOffset = (Math.min(officePage, Math.max(1, Math.ceil(offices.length / EXEC_PAGE_SIZE))) - 1) * EXEC_PAGE_SIZE
  const pagedOffices = offices.slice(officeOffset, officeOffset + EXEC_PAGE_SIZE)
  const woredaOffset = (Math.min(woredaPage, Math.max(1, Math.ceil(woredas.length / EXEC_PAGE_SIZE))) - 1) * EXEC_PAGE_SIZE
  const pagedWoredas = woredas.slice(woredaOffset, woredaOffset + EXEC_PAGE_SIZE)
  const goalOffset = (Math.min(goalPage, Math.max(1, Math.ceil(goals.length / EXEC_PAGE_SIZE))) - 1) * EXEC_PAGE_SIZE
  const pagedGoals = goals.slice(goalOffset, goalOffset + EXEC_PAGE_SIZE)

  const pieData = useMemo(() => {
    const sc = summary?.status_counts
    if (!sc) return []
    return [
      { name: lab('On Track (≥90%)', 'በትርፍ ጊዜ (≥90%)'), value: sc.on_track, color: '#0f766e' },
      { name: lab('At Risk (75–89.9%)', 'አደጋ ላይ (75–89.9%)'), value: sc.at_risk, color: '#d98b2b' },
      { name: lab('Lagging (<75%)', 'ወደኋላ (<75%)'), value: sc.lagging, color: '#c9453a' },
    ].filter((d) => d.value > 0)
  }, [summary, lab])

  const clusterChartData = useMemo(
    () =>
      clusters.slice(0, 10).map((c) => ({
        name: (locale === 'am' ? c.name_am || c.name : c.name).slice(0, 16),
        planned: c.planned,
        actual: c.actual,
        pct: c.achievement_pct,
      })),
    [clusters, locale],
  )

  const show = (tab: ExecTab) => activeTab === 'all' || activeTab === tab

  return (
    <section className="hx-panel" style={{ display: 'grid', gap: 18 }}>
      {/* Section Filter Pills */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        {(
          [
            ['all', lab('All Sections', 'ሁሉም ክፍሎች')],
            ['framing', lab('1. Framing & Rules', '1. መግቢያ እና ደንቦች')],
            ['clusters', lab('2. Clusters & Charts', '2. ክላስተሮች እና ግራፎች')],
            ['offices', lab('3. Offices / Sectors', '3. ጽ/ቤቶች / ዘርፎች')],
            ['woredas', lab('4. Woreda Matrix', '4. የወረዳ ማትሪክስ')],
            ['actions', lab('5. Insights & Actions', '5. ግኝቶች እና እርምጃዎች')],
          ] as Array<[ExecTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={activeTab === id ? 'hx-btn hx-btn-primary' : 'hx-btn hx-btn-ghost'}
            onClick={() => setActiveTab(id)}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          className="hx-btn"
          style={{ marginLeft: 'auto', background: '#d98b2b', color: '#fff', border: 0 }}
          onClick={onExportPptx}
        >
          <Presentation size={16} /> {lab('Export PPT (.pptx)', 'PPT (.pptx) አውርድ')}
        </button>
      </div>

      {isLoading && (
        <p className="hx-muted">{lab('Loading executive report analytics...', 'የሪፖርት ትንተና በመጫን ላይ...')}</p>
      )}

      {/* 1. Opening, KPIs & Evaluation Rules */}
      {show('framing') && summary && (
        <div style={{ display: 'grid', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
            <div className="hx-kpi-card" style={{ padding: 14, borderRadius: 10, border: '1px solid var(--hx-line)' }}>
              <span className="hx-muted" style={{ fontSize: 12 }}>{lab('Total Planned', 'ጠቅላላ ዕቅድ')}</span>
              <strong style={{ fontSize: 22, display: 'block' }}>{fmt(summary.total_planned)}</strong>
              <small>{summary.total_activities} {lab('activities', 'ተግባራት')}</small>
            </div>
            <div className="hx-kpi-card" style={{ padding: 14, borderRadius: 10, border: '1px solid var(--hx-line)' }}>
              <span className="hx-muted" style={{ fontSize: 12 }}>{lab('Recorded Actual', 'የተመዘገበ ክንውን')}</span>
              <strong style={{ fontSize: 22, display: 'block', color: '#0f766e' }}>{fmt(summary.total_actual)}</strong>
              <small>{lab('Gap', 'ልዩነት')}: {fmt(summary.gap)}</small>
            </div>
            <div className="hx-kpi-card" style={{ padding: 14, borderRadius: 10, border: '1px solid var(--hx-line)' }}>
              <span className="hx-muted" style={{ fontSize: 12 }}>{lab('Overall Achievement', 'አጠቃላይ አፈጻጸም')}</span>
              <strong style={{ fontSize: 22, display: 'block', color: bandColor(summary.achievement_pct) }}>
                {summary.achievement_pct.toFixed(1)}%
              </strong>
              <ProgressTrack pctVal={summary.achievement_pct} />
            </div>
            <div className="hx-kpi-card" style={{ padding: 14, borderRadius: 10, border: '1px solid var(--hx-line)' }}>
              <span className="hx-muted" style={{ fontSize: 12 }}>{lab('Execution Scope Split', 'የተግባር ደረጃ ክፍፍል')}</span>
              <strong style={{ fontSize: 15, display: 'block' }}>
                {lab('Office', 'ጽ/ቤት')}: {summary.office_level.actions} ({summary.office_level.achievement_pct}%)
              </strong>
              <small style={{ color: '#0f766e', fontWeight: 600 }}>
                {lab('Woreda', 'ወረዳ')}: {summary.woreda_level.actions} ({summary.woreda_level.achievement_pct}%) · {woredas.length} {lab('Woredas', 'ወረዳዎች')}
              </small>
            </div>
          </div>
        </div>
      )}

      {/* 2. Charts & Cluster Progress Bars */}
      {show('clusters') && (
        <div style={{ display: 'grid', gap: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
            <div style={{ padding: 14, borderRadius: 10, border: '1px solid var(--hx-line)', background: '#fff' }}>
              <h3 style={{ margin: '0 0 10px', fontSize: 15, display: 'flex', alignItems: 'center', gap: 6 }}>
                <BarChart3 size={16} /> {lab('Cluster Planned vs. Actual', 'የክላስተር ዕቅድ ከክንውን ጋር')}
              </h3>
              <div style={{ width: '100%', height: 250 }}>
                <ResponsiveContainer>
                  <BarChart data={clusterChartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="planned" name={lab('Plan', 'ዕቅድ')} fill="#94a3b8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="actual" name={lab('Actual', 'ክንውን')} fill="#0f766e" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div style={{ padding: 14, borderRadius: 10, border: '1px solid var(--hx-line)', background: '#fff' }}>
              <h3 style={{ margin: '0 0 10px', fontSize: 15, display: 'flex', alignItems: 'center', gap: 6 }}>
                <TrendingUp size={16} /> {lab('Weekly Execution Trend', 'ሳምንታዊ የአፈጻጸም አዝማሚያ')}
              </h3>
              <div style={{ width: '100%', height: 250 }}>
                <ResponsiveContainer>
                  <BarChart data={trend}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="planned" name={lab('Weekly Plan', 'ሳምንታዊ ዕቅድ')} fill="#cbd5e1" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="actual" name={lab('Weekly Actual', 'ሳምንታዊ ክንውን')} fill="#14493f" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {pieData.length > 0 && (
              <div style={{ padding: 14, borderRadius: 10, border: '1px solid var(--hx-line)', background: '#fff' }}>
                <h3 style={{ margin: '0 0 10px', fontSize: 15 }}>
                  {lab('Activity Status Distribution', 'የተግባራት ሁኔታ ስርጭት')}
                </h3>
                <div style={{ width: '100%', height: 250 }}>
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                        {pieData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>

          {clusters.length > 0 && (
            <div style={{ overflowX: 'auto' }}>
              <h3 style={{ margin: '0 0 8px', fontSize: 15 }}>
                {lab('Cluster Scorecard & Progress Bars', 'የክላስተሮች የአፈጻጸም ደረጃ እና አሞሌ')}
              </h3>
              <table className="hx-table">
                <thead>
                  <tr>
                    <th>{lab('Rank', 'ደረጃ')}</th>
                    <th>{lab('Cluster', 'ክላስተር')}</th>
                    <th className="num">{lab('Planned', 'ዕቅድ')}</th>
                    <th className="num">{lab('Actual', 'ክንውን')}</th>
                    <th className="num">{lab('Variance', 'ልዩነት')}</th>
                    <th style={{ minWidth: 180 }}>{lab('Progress', 'አፈጻጸም (%)')}</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedClusters.map((c) => (
                    <tr key={c.id} style={{ background: c.rank === 1 ? 'rgba(217, 119, 6, 0.08)' : c.achievement_pct < 75 ? 'rgba(201, 69, 58, 0.06)' : undefined }}>
                      <td>
                        <span style={{ fontWeight: 700, color: c.rank === 1 ? '#b45309' : undefined }}>
                          {c.rank === 1 ? '🥇 ' : ''}#{c.rank}
                        </span>
                      </td>
                      <td><strong>{locale === 'am' ? c.name_am || c.name : c.name}</strong></td>
                      <td className="num">{fmt(c.planned)}</td>
                      <td className="num">{fmt(c.actual)}</td>
                      <td className="num">{fmt(c.gap)}</td>
                      <td><ProgressTrack pctVal={c.achievement_pct} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {clusters.length > EXEC_PAGE_SIZE && (
                <Pagination
                  count={clusters.length}
                  limit={EXEC_PAGE_SIZE}
                  offset={clusterOffset}
                  onOffsetChange={(nextOffset) => setClusterPage(Math.floor(nextOffset / EXEC_PAGE_SIZE) + 1)}
                  locale={locale}
                />
              )}
            </div>
          )}
        </div>
      )}

      {/* 3. Office / Sub-Sector Breakdown */}
      {show('offices') && offices.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <h3 style={{ margin: '0 0 8px', fontSize: 15 }}>
            {lab('Sub-Sector / Office Performance', 'የጽ/ቤቶች እና ዘርፎች አፈጻጸም')}
          </h3>
          <table className="hx-table">
            <thead>
              <tr>
                <th>{lab('Overall #', 'ጠቅላላ ደረጃ')}</th>
                <th>{lab('In Cluster #', 'በክላስተር')}</th>
                <th>{lab('Office', 'ጽ/ቤት')}</th>
                <th>{lab('Cluster', 'ክላስተር')}</th>
                <th className="num">{lab('Planned', 'ዕቅድ')}</th>
                <th className="num">{lab('Actual', 'ክንውን')}</th>
                <th className="num">{lab('Gap', 'ልዩነት')}</th>
                <th style={{ minWidth: 180 }}>{lab('Progress', 'አፈጻጸም (%)')}</th>
              </tr>
            </thead>
            <tbody>
              {pagedOffices.map((o) => (
                <tr key={o.id} style={{ background: o.rank === 1 ? 'rgba(217, 119, 6, 0.08)' : o.achievement_pct < 75 ? 'rgba(201, 69, 58, 0.06)' : undefined }}>
                  <td>
                    <strong style={{ color: o.rank === 1 ? '#b45309' : undefined }}>
                      {o.rank === 1 ? '🥇 ' : ''}#{o.rank}
                    </strong>
                  </td>
                  <td>
                    <span style={{ fontWeight: 600, color: '#14493f' }}>
                      #{o.cluster_rank ?? '-'}
                    </span>
                  </td>
                  <td><strong>{locale === 'am' ? o.name_am || o.name : o.name}</strong></td>
                  <td className="hx-muted">{locale === 'am' ? o.cluster_am || o.cluster : o.cluster}</td>
                  <td className="num">{fmt(o.planned)}</td>
                  <td className="num">{fmt(o.actual)}</td>
                  <td className="num">{fmt(o.gap)}</td>
                  <td><ProgressTrack pctVal={o.achievement_pct} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {offices.length > EXEC_PAGE_SIZE && (
            <Pagination
              count={offices.length}
              limit={EXEC_PAGE_SIZE}
              offset={officeOffset}
              onOffsetChange={(nextOffset) => setOfficePage(Math.floor(nextOffset / EXEC_PAGE_SIZE) + 1)}
              locale={locale}
            />
          )}
        </div>
      )}

      {/* 4. Woreda-by-Woreda Matrix */}
      {show('woredas') && woredas.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <h3 style={{ margin: '0 0 8px', fontSize: 15, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Award size={16} /> {lab('Woreda-by-Woreda Scorecard & Ranking', 'የወረዳዎች አፈጻጸም ማትሪክስ እና ደረጃ')}
          </h3>
          <table className="hx-table">
            <thead>
              <tr>
                <th>{lab('Overall #', 'ጠቅላላ ደረጃ')}</th>
                <th>{lab('In Office / Cluster', 'በጽ/ቤት / ክላስተር')}</th>
                <th>{lab('Woreda', 'ወረዳ')}</th>
                <th>{lab('Office', 'ጽ/ቤት')}</th>
                <th className="num">{lab('Planned', 'ዕቅድ')}</th>
                <th className="num">{lab('Actual', 'ክንውን')}</th>
                <th className="num">{lab('Gap', 'ልዩነት')}</th>
                <th style={{ minWidth: 180 }}>{lab('Progress', 'አፈጻጸም (%)')}</th>
              </tr>
            </thead>
            <tbody>
              {pagedWoredas.map((w) => (
                <tr
                  key={w.id}
                  style={{
                    background:
                      w.rank === 1
                        ? 'rgba(217, 119, 6, 0.10)'
                        : w.achievement_pct < 75
                          ? 'rgba(201, 69, 58, 0.08)'
                          : undefined,
                  }}
                >
                  <td>
                    <span
                      style={{
                        display: 'inline-block',
                        padding: '2px 8px',
                        borderRadius: 999,
                        fontWeight: 700,
                        fontSize: 12,
                        background: w.rank === 1 ? '#fef3c7' : bandBg(w.achievement_pct),
                        color: w.rank === 1 ? '#b45309' : bandColor(w.achievement_pct),
                      }}
                    >
                      {w.rank === 1 ? '🥇 ' : ''}#{w.rank}
                    </span>
                  </td>
                  <td>
                    <span style={{ fontWeight: 600, fontSize: 12, color: '#14493f' }}>
                      {lab('Off', 'ጽ')}: #{w.office_rank ?? '-'} · {lab('Cl', 'ክ')}: #{w.cluster_rank ?? '-'}
                    </span>
                  </td>
                  <td><strong>{locale === 'am' ? w.name_am || w.name : w.name}</strong></td>
                  <td>{locale === 'am' ? w.office_am || w.office : w.office}</td>
                  <td className="num">{fmt(w.planned)}</td>
                  <td className="num">{fmt(w.actual)}</td>
                  <td className="num">{fmt(w.gap)}</td>
                  <td><ProgressTrack pctVal={w.achievement_pct} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {woredas.length > EXEC_PAGE_SIZE && (
            <Pagination
              count={woredas.length}
              limit={EXEC_PAGE_SIZE}
              offset={woredaOffset}
              onOffsetChange={(nextOffset) => setWoredaPage(Math.floor(nextOffset / EXEC_PAGE_SIZE) + 1)}
              locale={locale}
            />
          )}
        </div>
      )}

      {/* 5. AI Insights, Goals/Actions & Corrective Actions */}
      {show('actions') && (
        <div style={{ display: 'grid', gap: 16 }}>
          {goals.length > 0 && (
            <div style={{ overflowX: 'auto' }}>
              <h3 style={{ margin: '0 0 8px', fontSize: 15 }}>
                {lab('Goals & Key Actions Analysis', 'የግቦች እና ቁልፍ ተግባራት ትንተና')}
              </h3>
              <table className="hx-table">
                <thead>
                  <tr>
                    <th>{lab('Rank', 'ደረጃ')}</th>
                    <th>{lab('Goal', 'ግብ')}</th>
                    <th>{lab('Office', 'ጽ/ቤት')}</th>
                    <th className="num">{lab('Actions', 'ተግባራት')}</th>
                    <th className="num">{lab('Planned', 'ዕቅድ')}</th>
                    <th className="num">{lab('Actual', 'ክንውን')}</th>
                    <th style={{ minWidth: 180 }}>{lab('Progress', 'አፈጻጸም (%)')}</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedGoals.map((g) => (
                    <tr key={g.id} style={{ background: g.rank === 1 ? 'rgba(217, 119, 6, 0.08)' : g.achievement_pct < 75 ? 'rgba(201, 69, 58, 0.06)' : undefined }}>
                      <td><strong>#{g.rank}</strong></td>
                      <td><strong>{locale === 'am' ? g.name_am || g.name : g.name}</strong></td>
                      <td>{locale === 'am' ? g.office_am || g.office : g.office}</td>
                      <td className="num">{g.actions}</td>
                      <td className="num">{fmt(g.planned)}</td>
                      <td className="num">{fmt(g.actual)}</td>
                      <td><ProgressTrack pctVal={g.achievement_pct} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {goals.length > EXEC_PAGE_SIZE && (
                <Pagination
                  count={goals.length}
                  limit={EXEC_PAGE_SIZE}
                  offset={goalOffset}
                  onOffsetChange={(nextOffset) => setGoalPage(Math.floor(nextOffset / EXEC_PAGE_SIZE) + 1)}
                  locale={locale}
                />
              )}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
          <div style={{ padding: 14, borderRadius: 10, background: 'rgba(15, 118, 110, 0.08)', border: '1px solid rgba(15, 118, 110, 0.25)' }}>
            <h4 style={{ margin: '0 0 8px', color: '#0f766e', display: 'flex', alignItems: 'center', gap: 6 }}>
              <CheckCircle2 size={16} /> {lab('Key Strengths', 'ጠንካራ ጎኖች')}
            </h4>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, display: 'grid', gap: 4 }}>
              {(ai?.strengths?.length ? ai.strengths : clusters.slice(0, 3).map((c) => `${locale === 'am' ? c.name_am || c.name : c.name}: ${c.achievement_pct}%`)).map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>

          <div style={{ padding: 14, borderRadius: 10, background: 'rgba(201, 69, 58, 0.08)', border: '1px solid rgba(201, 69, 58, 0.25)' }}>
            <h4 style={{ margin: '0 0 8px', color: '#c9453a', display: 'flex', alignItems: 'center', gap: 6 }}>
              <ShieldAlert size={16} /> {lab('Bottlenecks & Gaps', 'ተግዳሮቶችና ክፍተቶች')}
            </h4>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, display: 'grid', gap: 4 }}>
              {(ai?.gaps?.length ? ai.gaps : (data?.underperforming ?? []).slice(0, 3).map((u) => `${locale === 'am' ? u.action_am || u.action : u.action}: ${u.achievement_pct}%`)).map((g, i) => (
                <li key={i}>{g}</li>
              ))}
            </ul>
          </div>

          <div style={{ padding: 14, borderRadius: 10, background: '#f5f8f7', border: '1px solid var(--hx-line)' }}>
            <h4 style={{ margin: '0 0 8px', color: '#14493f' }}>
              {lab('Corrective Actions & Motto', 'የማስተካከያ እርምጃዎች')}
            </h4>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, display: 'grid', gap: 4 }}>
              {(ai?.recommendations?.length
                ? ai.recommendations
                : [
                    lab('Focus weekly follow-ups on Red (<75%) Woredas and Offices.', 'ቀይ (<75%) ውጤት ባስመዘገቡ ወረዳዎችና ጽ/ቤቶች ላይ ሳምንታዊ ክትትል ማጠናከር።'),
                    lab('Scale best practices from Rank #1 Clusters and Woredas.', 'ከፍተኛ ደረጃ ካላቸው ክላስተሮችና ወረዳዎች ልምድ መቅሰም።'),
                  ]
              ).map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
            <p style={{ margin: '10px 0 0', fontWeight: 700, color: '#14493f', fontSize: 13 }}>
              «በታደሰ ገጽታ አዲስን ወደ ላቀ ከፍታ»
            </p>
          </div>
          </div>
        </div>
      )}
    </section>
  )
}
