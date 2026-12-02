import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  BarChart3,
  Bot,
  Building2,
  Layers,
  MapPin,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { toast } from 'sonner'

import { useGenerateAiInsightsMutation, useGetReportAnalyticsQuery } from '@/api/hadaf-api'
import { errorMessage } from '@/api/client'
import { Pagination } from '@/components/ui/pagination'
import { useWorkspace } from '@/components/workspace-provider'
import { makeLab } from '@/i18n'
import type { Locale } from '@/i18n'
import { fmt } from '@/lib/format'

const PIE_COLORS = ['#0f766e', '#d98b2b', '#c9453a']
const AI_PAGE_SIZE = 10

export function AiAnalyticsPanel({
  locale,
  start,
  end,
  filterCluster,
  filterOffice,
  onDrillLevelChange,
}: {
  locale: Locale
  start?: string
  end?: string
  filterCluster?: number | 'all'
  filterOffice?: number | 'all'
  onDrillLevelChange?: (state: { level: 'overall' | 'cluster' | 'office'; cluster?: number; office?: number }) => void
}) {
  const lab = makeLab(locale)
  const { bootstrap } = useWorkspace()
  const clusters = bootstrap?.clusters ?? []
  const offices = bootstrap?.offices ?? []

  const [level, setLevel] = useState<'overall' | 'cluster' | 'office'>('overall')
  const [clusterId, setClusterId] = useState<number | undefined>(undefined)
  const [officeId, setOfficeId] = useState<number | undefined>(undefined)
  const [woredaId, setWoredaId] = useState<number | undefined>(undefined)
  const [clusterPage, setClusterPage] = useState(1)
  const [officePage, setOfficePage] = useState(1)
  const [woredaPage, setWoredaPage] = useState(1)
  const [underperformingPage, setUnderperformingPage] = useState(1)

  useEffect(() => {
    setClusterPage(1)
    setOfficePage(1)
    setWoredaPage(1)
    setUnderperformingPage(1)
  }, [level, clusterId, officeId, woredaId, start, end])

  useEffect(() => {
    if (filterOffice && filterOffice !== 'all') {
      const found = offices.find((o) => o.id === filterOffice)
      setLevel('office')
      setOfficeId(filterOffice)
      setClusterId(found?.cluster_id)
      setWoredaId(undefined)
    } else if (filterCluster && filterCluster !== 'all') {
      setLevel('cluster')
      setClusterId(filterCluster)
      setOfficeId(undefined)
      setWoredaId(undefined)
    } else {
      setLevel('overall')
      setClusterId(undefined)
      setOfficeId(undefined)
      setWoredaId(undefined)
    }
  }, [filterCluster, filterOffice, offices])

  const { data, isLoading } = useGetReportAnalyticsQuery({
    level,
    cluster: clusterId,
    office: officeId,
    woreda: woredaId,
    start: start || undefined,
    end: end || undefined,
  })

  const [generateAi, aiState] = useGenerateAiInsightsMutation()
  const [aiOverride, setAiOverride] = useState<NonNullable<typeof data>['ai_insights'] | null>(null)

  const filteredOffices = clusterId ? offices.filter((o) => o.cluster_id === clusterId) : offices
  const woredas = (bootstrap?.woredas ?? []).filter((w) => !officeId || w.office_id === officeId)

  function updateLevel(next: 'overall' | 'cluster' | 'office') {
    setLevel(next)
    setAiOverride(null)
    let nextCluster = clusterId
    let nextOffice = officeId
    if (next === 'overall') {
      nextCluster = undefined
      nextOffice = undefined
      setWoredaId(undefined)
    } else if (next === 'cluster') {
      nextCluster = clusterId ?? clusters[0]?.id
      nextOffice = undefined
      setWoredaId(undefined)
    } else {
      nextOffice = officeId ?? filteredOffices[0]?.id ?? offices[0]?.id
      const foundOffice = offices.find((o) => o.id === nextOffice)
      nextCluster = foundOffice?.cluster_id ?? clusterId
    }
    setClusterId(nextCluster)
    setOfficeId(nextOffice)
    onDrillLevelChange?.({ level: next, cluster: nextCluster, office: nextOffice })
  }

  async function runAiInsights() {
    try {
      const res = await generateAi({
        level,
        cluster: clusterId,
        office: officeId,
        woreda: woredaId,
      }).unwrap()
      setAiOverride(res.ai_insights)
      toast.success(
        res.ai_insights.provider === 'groq'
          ? lab('AI insights generated from live data.', 'የAI ትንተና ከእውነተኛ መረጃ ተፈጥሯል።')
          : lab('Statistical insights refreshed.', 'ስታቲስቲካዊ ግንዛቤዎች ታድሰዋል።'),
      )
    } catch (cause) {
      toast.error(errorMessage(cause))
    }
  }

  if (isLoading || !data) {
    return (
      <article className="hx-panel">
        <p className="hx-muted">{lab('Loading multi-level analytics…', 'ባለብዙ ደረጃ ትንተና በመጫን ላይ…')}</p>
      </article>
    )
  }

  const ai = aiOverride ?? data.ai_insights
  const summary = data.summary
  const forecast = data.forecast
  const clusterOffset = (Math.min(clusterPage, Math.max(1, Math.ceil(data.clusters.length / AI_PAGE_SIZE))) - 1) * AI_PAGE_SIZE
  const pagedClusters = data.clusters.slice(clusterOffset, clusterOffset + AI_PAGE_SIZE)
  const officeOffset = (Math.min(officePage, Math.max(1, Math.ceil(data.offices.length / AI_PAGE_SIZE))) - 1) * AI_PAGE_SIZE
  const pagedOffices = data.offices.slice(officeOffset, officeOffset + AI_PAGE_SIZE)
  const woredaOffset = (Math.min(woredaPage, Math.max(1, Math.ceil(data.woredas.length / AI_PAGE_SIZE))) - 1) * AI_PAGE_SIZE
  const pagedWoredas = data.woredas.slice(woredaOffset, woredaOffset + AI_PAGE_SIZE)
  const underperformingOffset = (Math.min(underperformingPage, Math.max(1, Math.ceil(data.underperforming.length / AI_PAGE_SIZE))) - 1) * AI_PAGE_SIZE
  const pagedUnderperforming = data.underperforming.slice(underperformingOffset, underperformingOffset + AI_PAGE_SIZE)
  const comparisonData =
    level === 'overall' ? data.clusters : level === 'cluster' ? data.offices : data.woredas.length ? data.woredas : data.offices
  const pieData = [
    { name: lab('On track', 'በትርፍ ጊዜ'), value: summary.status_counts.on_track },
    { name: lab('At risk', 'አደጋ ላይ'), value: summary.status_counts.at_risk },
    { name: lab('Lagging', 'ወደኋላ'), value: summary.status_counts.lagging },
  ]
  const stackedLevelData = [
    {
      name: lab('Office-level', 'የጽ/ቤት ደረጃ'),
      Planned: summary.office_level.planned,
      Actual: summary.office_level.actual,
      actions: summary.office_level.actions,
      pct: summary.office_level.achievement_pct,
    },
    {
      name: lab('Woreda-level', 'የወረዳ ደረጃ'),
      Planned: summary.woreda_level.planned,
      Actual: summary.woreda_level.actual,
      actions: summary.woreda_level.actions,
      pct: summary.woreda_level.achievement_pct,
    },
  ]

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {/* Multi-level selector */}
      <article className="hx-panel">
        <header className="hx-panel-head" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h2>{lab('AI Reporting & Multi-Level Analytics', 'AI ሪፖርት እና ባለብዙ ደረጃ ትንተና')}</h2>
            <p>
              {lab(
                'Drill down from Overall → Cluster → Office → Woreda with weighted uncapped achievement calculations.',
                'ከአጠቃላይ → ክላስተር → ጽ/ቤት → ወረዳ በትክክለኛ ክብደት ስሌት ይመልከቱ።',
              )}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="hx-segmented">
              <button
                type="button"
                className={level === 'overall' ? 'is-active' : ''}
                onClick={() => updateLevel('overall')}
              >
                <BarChart3 size={14} /> {lab('Overall', 'አጠቃላይ')}
              </button>
              <button
                type="button"
                className={level === 'cluster' ? 'is-active' : ''}
                onClick={() => updateLevel('cluster')}
              >
                <Layers size={14} /> {lab('Cluster', 'ክላስተር')}
              </button>
              <button
                type="button"
                className={level === 'office' ? 'is-active' : ''}
                onClick={() => updateLevel('office')}
              >
                <Building2 size={14} /> {lab('Office', 'ጽ/ቤት')}
              </button>
            </div>

            {level !== 'overall' && (
              <select
                className="hx-select"
                value={clusterId ?? ''}
                onChange={(e) => {
                  const cid = e.target.value ? Number(e.target.value) : undefined
                  setClusterId(cid)
                  setOfficeId(undefined)
                  setWoredaId(undefined)
                  onDrillLevelChange?.({ level, cluster: cid, office: undefined })
                }}
              >
                {clusters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {locale === 'am' && c.name_am ? c.name_am : c.name}
                  </option>
                ))}
              </select>
            )}

            {level === 'office' && (
              <select
                className="hx-select"
                value={officeId ?? ''}
                onChange={(e) => {
                  const oid = e.target.value ? Number(e.target.value) : undefined
                  setOfficeId(oid)
                  setWoredaId(undefined)
                  onDrillLevelChange?.({ level, cluster: clusterId, office: oid })
                }}
              >
                {filteredOffices.map((o) => (
                  <option key={o.id} value={o.id}>
                    {locale === 'am' && o.name_am ? o.name_am : o.name}
                  </option>
                ))}
              </select>
            )}

            {woredas.length > 0 && (
              <select
                className="hx-select"
                value={woredaId ?? ''}
                onChange={(e) => setWoredaId(e.target.value ? Number(e.target.value) : undefined)}
              >
                <option value="">{lab('All Woredas', 'ሁሉም ወረዳዎች')}</option>
                {woredas.map((w) => (
                  <option key={w.id} value={w.id}>
                    {locale === 'am' && w.name_am ? w.name_am : w.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </header>

        {/* Consolidated KPI strip */}
        <div className="hx-kpis" style={{ marginTop: 12 }}>
          <div className="hx-kpi">
            <span>{lab('Weighted achievement', 'አጠቃላይ አፈጻጸም')}</span>
            <strong>{fmt(summary.achievement_pct)}%</strong>
          </div>
          <div className="hx-kpi">
            <span>{lab('Total planned', 'አጠቃላይ ዕቅድ')}</span>
            <strong>{fmt(summary.total_planned)}</strong>
          </div>
          <div className="hx-kpi">
            <span>{lab('Total executed', 'አጠቃላይ ክንውን')}</span>
            <strong>{fmt(summary.total_actual)}</strong>
          </div>
          <div className="hx-kpi">
            <span>{lab('Office vs Woreda', 'ጽ/ቤት እና ወረዳ')}</span>
            <strong>
              {summary.office_level.actions} / {summary.woreda_level.actions}
            </strong>
          </div>
        </div>
      </article>

      {/* Interactive Charts Grid */}
      <div className="hx-overview-grid">
        <article className="hx-panel">
          <header className="hx-panel-head">
            <div>
              <h3>{lab('Planned vs. Actual Comparison', 'የዕቅድ እና የክንውን ንጽጽር')}</h3>
              <p>{lab('Bar comparison across units in current scope', 'በተመረጠው ወሰን የንጽጽር ግራፍ')}</p>
            </div>
          </header>
          <div style={{ width: '100%', height: 260 }}>
            <ResponsiveContainer>
              <BarChart data={comparisonData.slice(0, 10)}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="planned" name={lab('Planned', 'ዕቅድ')} fill="#94a3b8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="actual" name={lab('Actual', 'ክንውን')} fill="#0f766e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="hx-panel">
          <header className="hx-panel-head">
            <div>
              <h3>{lab('Weekly Execution Trend (Area)', 'ሳምንታዊ አፈጻጸም አዝማሚያ')}</h3>
              <p>{lab('Cumulative planned vs executed trajectory', 'ተከታታይ ዕቅድ እና ክንውን')}</p>
            </div>
          </header>
          <div style={{ width: '100%', height: 260 }}>
            <ResponsiveContainer>
              <AreaChart data={data.trend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="cumulative_planned"
                  name={lab('Cumulative Planned', 'ድምር ዕቅድ')}
                  stroke="#64748b"
                  fill="#e2e8f0"
                />
                <Area
                  type="monotone"
                  dataKey="cumulative_actual"
                  name={lab('Cumulative Actual', 'ድምር ክንውን')}
                  stroke="#0f766e"
                  fill="#99f6e4"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="hx-panel">
          <header className="hx-panel-head">
            <div>
              <h3>{lab('Activity Status Distribution', 'የተግባራት ሁኔታ ስርጭት')}</h3>
              <p>{lab('Doughnut breakdown by status band', 'በሁኔታ ደረጃ ክፍፍል')}</p>
            </div>
          </header>
          <div style={{ width: '100%', height: 240 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={84} paddingAngle={3}>
                  {pieData.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="hx-panel">
          <header className="hx-panel-head">
            <div>
              <h3>{lab('Office vs. Woreda Execution (Stacked)', 'የጽ/ቤት እና የወረዳ አፈጻጸም')}</h3>
              <p>{lab('Consolidated without double-counting', 'ያለ ድርብ ቆጠራ የተጠቃለለ')}</p>
            </div>
          </header>
          <div style={{ width: '100%', height: 240 }}>
            <ResponsiveContainer>
              <BarChart data={stackedLevelData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="Planned" stackId="a" fill="#94a3b8" />
                <Bar dataKey="Actual" stackId="a" fill="#0f766e" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>
      </div>

      {/* Forecasting & Early Warnings */}
      <article className="hx-panel">
        <header className="hx-panel-head">
          <div>
            <h3>
              <TrendingUp size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              {lab('Forecasting & Early Target-Miss Detection', 'ትንበያ እና ቀድሞ ማስጠንቀቂያ')}
            </h3>
            <p>
              {lab(
                'Historical actuals are shown separately from pace-based projections.',
                'ታሪካዊ ክንውኖች ከትንበያ ግምቶች ተለይተው ይቀርባሉ።',
              )}
            </p>
          </div>
          {forecast.available && (
            <span className="hx-pill is-pending">
              {lab(
                `Projected end-of-quarter: ${fmt(forecast.projected_achievement_pct ?? 0)}%`,
                `የሩብ ዓመት መጨረሻ ትንበያ: ${fmt(forecast.projected_achievement_pct ?? 0)}%`,
              )}
            </span>
          )}
        </header>

        {!forecast.available ? (
          <p className="hx-muted">{forecast.message}</p>
        ) : (
          <div style={{ width: '100%', height: 240 }}>
            <ResponsiveContainer>
              <LineChart data={forecast.series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="actual"
                  name={lab('Historical Actual', 'ያለፈ ክንውን')}
                  stroke="#0f766e"
                  strokeWidth={2.5}
                  connectNulls={false}
                />
                <Line
                  type="monotone"
                  dataKey="forecast"
                  name={lab('Projected Forecast', 'ትንበያ')}
                  stroke="#d98b2b"
                  strokeDasharray="6 4"
                  strokeWidth={2.5}
                  connectNulls={false}
                />
                <Line
                  type="monotone"
                  dataKey="target_pace"
                  name={lab('Target Pace', 'የታቀደ ፍጥነት')}
                  stroke="#94a3b8"
                  strokeWidth={1.5}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </article>

      {/* Hierarchical Rankings: Cluster -> Office -> Woreda */}
      {data.clusters.length > 0 && (
        <article className="hx-panel">
          <header className="hx-panel-head">
            <div>
              <h3>
                <Layers size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                {lab('Cluster Ranking & Comparison (Consolidated from Offices & Woredas)', 'የክላስተር ደረጃ እና ንጽጽር (ከጽ/ቤቶች እና ወረዳዎች የተጠቃለለ)')}
              </h3>
            </div>
          </header>
          <table className="hx-table">
            <thead>
              <tr>
                <th>{lab('Rank', 'ደረጃ')}</th>
                <th>{lab('Cluster', 'ክላስተር')}</th>
                <th>{lab('Activities', 'ተግባራት')}</th>
                <th>{lab('Planned', 'ዕቅድ')}</th>
                <th>{lab('Actual', 'ክንውን')}</th>
                <th>{lab('Achievement %', 'አፈጻጸም %')}</th>
              </tr>
            </thead>
            <tbody>
              {pagedClusters.map((c, idx) => (
                <tr key={c.id}>
                  <td><span className="hx-pill is-approved">#{c.rank || clusterOffset + idx + 1}</span></td>
                  <td><strong>{locale === 'am' && c.name_am ? c.name_am : c.name}</strong></td>
                  <td>{c.actions}</td>
                  <td>{fmt(c.planned)}</td>
                  <td>{fmt(c.actual)}</td>
                  <td><strong>{fmt(c.achievement_pct)}%</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.clusters.length > AI_PAGE_SIZE && (
            <Pagination
              count={data.clusters.length}
              limit={AI_PAGE_SIZE}
              offset={clusterOffset}
              onOffsetChange={(nextOffset) => setClusterPage(Math.floor(nextOffset / AI_PAGE_SIZE) + 1)}
              locale={locale}
            />
          )}
        </article>
      )}

      {data.offices.length > 0 && (
        <article className="hx-panel">
          <header className="hx-panel-head">
            <div>
              <h3>
                <Building2 size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                {lab('Office Ranking & Comparison (Office + Woreda Sum)', 'የጽ/ቤት ደረጃ እና ንጽጽር (የጽ/ቤት እና የወረዳ ድምር)')}
              </h3>
            </div>
          </header>
          <table className="hx-table">
            <thead>
              <tr>
                <th>{lab('Rank', 'ደረጃ')}</th>
                <th>{lab('Office', 'ጽ/ቤት')}</th>
                <th>{lab('Cluster', 'ክላስተር')}</th>
                <th>{lab('Activities', 'ተግባራት')}</th>
                <th>{lab('Planned', 'ዕቅድ')}</th>
                <th>{lab('Actual', 'ክንውን')}</th>
                <th>{lab('Achievement %', 'አፈጻጸም %')}</th>
              </tr>
            </thead>
            <tbody>
              {pagedOffices.map((o, idx) => (
                <tr key={o.id}>
                  <td><span className="hx-pill is-approved">#{o.rank || officeOffset + idx + 1}</span></td>
                  <td><strong>{locale === 'am' && o.name_am ? o.name_am : o.name}</strong></td>
                  <td>{o.cluster || '—'}</td>
                  <td>{o.actions}</td>
                  <td>{fmt(o.planned)}</td>
                  <td>{fmt(o.actual)}</td>
                  <td><strong>{fmt(o.achievement_pct)}%</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.offices.length > AI_PAGE_SIZE && (
            <Pagination
              count={data.offices.length}
              limit={AI_PAGE_SIZE}
              offset={officeOffset}
              onOffsetChange={(nextOffset) => setOfficePage(Math.floor(nextOffset / AI_PAGE_SIZE) + 1)}
              locale={locale}
            />
          )}
        </article>
      )}

      {/* Woreda Breakdown */}
      {data.woredas.length > 0 && (
        <article className="hx-panel">
          <header className="hx-panel-head">
            <div>
              <h3>
                <MapPin size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                {lab('Woreda Ranking & Performance Comparison', 'የወረዳ ደረጃ እና የአፈጻጸም ንጽጽር')}
              </h3>
            </div>
          </header>
          <table className="hx-table">
            <thead>
              <tr>
                <th>{lab('Rank', 'ደረጃ')}</th>
                <th>{lab('Woreda', 'ወረዳ')}</th>
                <th>{lab('Office', 'ጽ/ቤት')}</th>
                <th>{lab('Activities', 'ተግባራት')}</th>
                <th>{lab('Planned', 'ዕቅድ')}</th>
                <th>{lab('Actual', 'ክንውን')}</th>
                <th>{lab('Achievement %', 'አፈጻጸም %')}</th>
              </tr>
            </thead>
            <tbody>
              {pagedWoredas.map((w, idx) => (
                <tr key={w.id}>
                  <td><span className="hx-pill is-approved">#{w.rank || woredaOffset + idx + 1}</span></td>
                  <td><strong>{locale === 'am' && w.name_am ? w.name_am : w.name}</strong></td>
                  <td>{w.office || '—'}</td>
                  <td>{w.actions}</td>
                  <td>{fmt(w.planned)}</td>
                  <td>{fmt(w.actual)}</td>
                  <td><strong>{fmt(w.achievement_pct)}%</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.woredas.length > AI_PAGE_SIZE && (
            <Pagination
              count={data.woredas.length}
              limit={AI_PAGE_SIZE}
              offset={woredaOffset}
              onOffsetChange={(nextOffset) => setWoredaPage(Math.floor(nextOffset / AI_PAGE_SIZE) + 1)}
              locale={locale}
            />
          )}
        </article>
      )}

      {/* AI Insights & Underperforming Activities */}
      <article className="hx-panel">
        <header className="hx-panel-head">
          <div>
            <h3>
              <Bot size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              {lab('AI Summary, Strengths, Gaps & Recommendations', 'የAI ማጠቃለያ፣ ጥንካሬዎች እና ምክረ ሃሳቦች')}
            </h3>
            <p className="hx-muted">
              {lab(`Source: ${ai.provider}`, `ምንጭ: ${ai.provider}`)}
            </p>
          </div>
          <button
            type="button"
            className="hx-btn hx-btn-primary"
            onClick={() => void runAiInsights()}
            disabled={aiState.isLoading}
          >
            <Sparkles size={14} /> {aiState.isLoading ? lab('Analyzing…', 'በመተንተን ላይ…') : lab('Generate AI Insights', 'AI ትንተና ፍጠር')}
          </button>
        </header>

        <p style={{ margin: '8px 0 12px', fontWeight: 500 }}>{ai.executive_summary}</p>

        <div className="hx-overview-grid">
          <div>
            <h4>{lab('Strengths', 'ጥንካሬዎች')}</h4>
            <ul>
              {ai.strengths.map((s, idx) => (
                <li key={idx}>{s}</li>
              ))}
            </ul>
          </div>
          <div>
            <h4>{lab('Weaknesses & Performance Gaps', 'ድክመቶች እና ክፍተቶች')}</h4>
            <ul>
              {[...ai.gaps, ...ai.weaknesses].map((g, idx) => (
                <li key={idx}>{g}</li>
              ))}
            </ul>
          </div>
        </div>

        <div style={{ marginTop: 12 }}>
          <h4>{lab('Recommendations', 'ምክረ ሃሳቦች')}</h4>
          <ul>
            {ai.recommendations.map((r, idx) => (
              <li key={idx}>{r}</li>
            ))}
          </ul>
        </div>

        {data.underperforming.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <h4>
              <AlertTriangle size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              {lab('Underperforming Activities', 'ዝቅተኛ አፈጻጸም ያላቸው ተግባራት')}
            </h4>
            <table className="hx-table">
              <thead>
                <tr>
                  <th>{lab('Action', 'ተግባር')}</th>
                  <th>{lab('Office / Woreda', 'ጽ/ቤት / ወረዳ')}</th>
                  <th>{lab('Planned', 'ዕቅድ')}</th>
                  <th>{lab('Actual', 'ክንውን')}</th>
                  <th>{lab('Achievement %', 'አፈጻጸም %')}</th>
                </tr>
              </thead>
              <tbody>
                {pagedUnderperforming.map((u, idx) => (
                  <tr key={underperformingOffset + idx}>
                    <td>{String(u.action ?? '')}</td>
                    <td>
                      {String(u.office ?? '')}
                      {u.woreda ? ` · ${String(u.woreda)}` : ''}
                    </td>
                    <td>{fmt(Number(u.planned ?? 0))}</td>
                    <td>{fmt(Number(u.actual ?? 0))}</td>
                    <td><strong>{fmt(Number(u.achievement_pct ?? 0))}%</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {data.underperforming.length > AI_PAGE_SIZE && (
              <Pagination
                count={data.underperforming.length}
                limit={AI_PAGE_SIZE}
                offset={underperformingOffset}
                onOffsetChange={(nextOffset) => setUnderperformingPage(Math.floor(nextOffset / AI_PAGE_SIZE) + 1)}
                locale={locale}
              />
            )}
          </div>
        )}
      </article>
    </div>
  )
}
