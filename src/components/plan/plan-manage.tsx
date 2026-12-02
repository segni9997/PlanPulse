'use client'

/**
 * Inline structure editing for the weekly execution grid.
 *
 * Everything the plan needs to grow — clusters, offices, metrics, jobs, targets
 * — is edited in place, on the table itself, instead of a separate admin screen.
 * The forms are deliberately small: one line, one save.
 */

import { localizedText, makeLab } from '@/i18n'
import type { Locale, TranslationFields } from '@/i18n'
import { useEffect, useState } from 'react'
import { Check, Layers, PlusCircle, Ruler, Target, Trash2, X } from 'lucide-react'
import type { ClusterDraft, GoalDraft, GoalPatch, GoalSummary, MetricDraft, MetricUnit, OfficeDraft } from '@/lib/types'
import { AiTranslateButton } from '@/components/ai'

type Mode = 'office' | 'goal' | 'cluster' | 'metric'

export interface ManageStripProps {
  locale: Locale
  clusters: { id: number; name: string; name_am?: string; color?: string; translations?: TranslationFields }[]
  offices?: { id: number; name: string; name_am?: string; code?: string; cluster_id: number; translations?: TranslationFields }[]
  goals?: GoalSummary[]
  units: MetricUnit[]
  onCreateCluster: (draft: ClusterDraft) => Promise<boolean>
  onUpdateCluster?: (id: number, patch: Partial<ClusterDraft>) => Promise<boolean>
  onRemoveCluster?: (id: number) => Promise<boolean>
  onCreateOffice: (draft: OfficeDraft) => Promise<boolean>
  onUpdateOffice?: (id: number, patch: Partial<OfficeDraft>) => Promise<boolean>
  onRemoveOffice?: (id: number, force?: boolean) => Promise<boolean>
  onCreateGoal?: (draft: GoalDraft) => Promise<boolean>
  onUpdateGoal?: (id: number, patch: GoalPatch) => Promise<boolean>
  onRemoveGoal?: (id: number, force?: boolean) => Promise<boolean>
  onCreateMetric: (draft: MetricDraft) => Promise<boolean>
  onUpdateMetric?: (id: number, patch: Partial<MetricDraft>) => Promise<boolean>
  onRemoveMetric?: (id: number) => Promise<boolean>
}

export function ManageStrip({
  locale,
  clusters,
  offices = [],
  goals = [],
  units,
  onCreateCluster,
  onUpdateCluster,
  onRemoveCluster,
  onCreateOffice,
  onUpdateOffice,
  onRemoveOffice,
  onCreateGoal,
  onUpdateGoal,
  onRemoveGoal,
  onCreateMetric,
  onUpdateMetric,
  onRemoveMetric,
}: ManageStripProps) {
  const lab = makeLab(locale)
  const [mode, setMode] = useState<Mode>('office')
  const [name, setName] = useState('')
  const [nameAm, setNameAm] = useState('')
  const [extra, setExtra] = useState('')
  const [clusterId, setClusterId] = useState<number | ''>(clusters[0]?.id ?? '')
  const [officeId, setOfficeId] = useState<number | ''>(offices[0]?.id ?? '')
  const [color, setColor] = useState<NonNullable<ClusterDraft['color']>>('teal')
  const [symbol, setSymbol] = useState('')
  const [busy, setBusy] = useState(false)
  const [removingId, setRemovingId] = useState<number | null>(null)

  useEffect(() => {
    if ((clusterId === '' || !clusters.some((c) => c.id === clusterId)) && clusters.length > 0) {
      setClusterId(clusters[0].id)
    }
  }, [clusters, clusterId])

  useEffect(() => {
    if ((officeId === '' || !offices.some((o) => o.id === officeId)) && offices.length > 0) {
      setOfficeId(offices[0].id)
    }
  }, [offices, officeId])

  const isMetric = mode === 'metric'
  const isCluster = mode === 'cluster'
  const isGoal = mode === 'goal'

  function reset() {
    setName('')
    setNameAm('')
    setExtra('')
    setSymbol('')
  }

  async function submit() {
    if (!name.trim() || busy) return
    setBusy(true)
    let ok = false
    if (mode === 'cluster') {
      ok = await onCreateCluster({ name: name.trim(), name_am: nameAm.trim() || undefined, color })
    } else if (mode === 'office') {
      const targetClusterId = clusterId !== '' ? Number(clusterId) : clusters[0]?.id
      if (!targetClusterId) {
        setBusy(false)
        return
      }
      ok = await onCreateOffice({
        name: name.trim(),
        name_am: nameAm.trim() || undefined,
        code: extra.trim().toUpperCase() || undefined,
        cluster_id: targetClusterId,
      })
    } else if (mode === 'goal') {
      const targetOfficeId = officeId !== '' ? Number(officeId) : offices[0]?.id
      if (!targetOfficeId) {
        setBusy(false)
        return
      }
      ok = (await onCreateGoal?.({
        office_id: targetOfficeId,
        title: name.trim(),
        title_am: nameAm.trim() || undefined,
        code: extra.trim().toUpperCase() || undefined,
      })) ?? false
    } else {
      ok = await onCreateMetric({
        code: name.trim().toUpperCase(),
        label: extra.trim() || name.trim(),
        symbol: symbol.trim() || name.trim().toLowerCase(),
        aggregation: extra.toLowerCase() === 'latest' ? 'LATEST' : 'SUM',
      })
    }
    setBusy(false)
    if (ok) reset()
  }

  return (
    <div className="hx-manage-strip">
      <div className="hx-manage-tabs" role="tablist" aria-label={lab('What to add', 'የሚጨመር')}>
        {(
          [
            ['office', lab('Office', 'ጽ/ቤት'), <PlusCircle size={14} key="o" />],
            ['goal', lab('Goal', 'ግብ'), <Target size={14} key="g" />],
            ['cluster', lab('Cluster', 'ክላስተር'), <Layers size={14} key="c" />],
            ['metric', lab('Metric', 'መለኪያ'), <Ruler size={14} key="m" />],
          ] as [Mode, string, React.ReactNode][]
        ).map(([id, label, icon]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={mode === id}
            className={mode === id ? 'is-active' : ''}
            onClick={() => {
              setMode(id)
              reset()
            }}
          >
            {icon}
            {label}
          </button>
        ))}
      </div>

      <div className="hx-manage-form">
        {isMetric ? (
          <>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={lab('Code · HECTARE', 'ኮድ · HECTARE')}
              aria-label={lab('Metric code', 'የመለኪያ ኮድ')}
            />
            <input
              value={extra}
              onChange={(event) => setExtra(event.target.value)}
              placeholder={lab('Label · Hectares', 'ስም · Hectares')}
              aria-label={lab('Metric label', 'የመለኪያ ስም')}
            />
            <input
              value={symbol}
              onChange={(event) => setSymbol(event.target.value)}
              placeholder={lab('Symbol · ha', 'ምልክት · ha')}
              aria-label={lab('Metric symbol', 'የመለኪያ ምልክት')}
            />
          </>
        ) : isGoal ? (
          <>
            <select
              value={officeId}
              onChange={(event) => setOfficeId(event.target.value === '' ? '' : Number(event.target.value))}
              aria-label={lab('Target office', 'ዒላማ ጽ/ቤት')}
            >
              <option value="">{lab('Office…', 'ጽ/ቤት…')}</option>
              {offices.map((office) => (
                <option key={office.id} value={office.id}>
                  {localizedText(office.translations, 'name', locale, office.name, office.name_am)}
                </option>
              ))}
            </select>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={lab('Goal title', 'የግብ ስም')}
              aria-label={lab('Goal title', 'የግብ ስም')}
            />
            <input
              value={nameAm}
              onChange={(event) => setNameAm(event.target.value)}
              placeholder={lab('Amharic title', 'የአማርኛ ስም')}
              aria-label={lab('Amharic title', 'የአማርኛ ስም')}
            />
            <AiTranslateButton
              text={name || nameAm}
              entity="goal"
              locale={locale}
              size="tiny"
              onApproved={(translations, detectedSource) => {
                if (translations.en && (!name || detectedSource !== 'en')) setName(translations.en)
                if (translations.am && (!nameAm || detectedSource !== 'am')) setNameAm(translations.am)
              }}
            />
            <input
              value={extra}
              onChange={(event) => setExtra(event.target.value)}
              placeholder={lab('Code · eg. G-WTR', 'ኮድ · ምሳሌ G-WTR')}
              aria-label={lab('Goal code', 'የግብ ኮድ')}
            />
          </>
        ) : (
          <>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={isCluster ? lab('Cluster name', 'የክላስተር ስም') : lab('Office name', 'የጽ/ቤት ስም')}
              aria-label={isCluster ? lab('Cluster name', 'የክላስተር ስም') : lab('Office name', 'የጽ/ቤት ስም')}
            />
            <input
              value={nameAm}
              onChange={(event) => setNameAm(event.target.value)}
              placeholder={lab('Amharic name', 'የአማርኛ ስም')}
              aria-label={lab('Amharic name', 'የአማርኛ ስም')}
            />
            <AiTranslateButton
              text={name || nameAm}
              entity={isCluster ? 'cluster' : 'office'}
              locale={locale}
              size="tiny"
              onApproved={(translations, detectedSource) => {
                if (translations.en && (!name || detectedSource !== 'en')) setName(translations.en)
                if (translations.am && (!nameAm || detectedSource !== 'am')) setNameAm(translations.am)
              }}
            />
            {isCluster ? (
              <select
                value={color}
                onChange={(event) => setColor(event.target.value as NonNullable<ClusterDraft['color']>)}
                aria-label={lab('Cluster colour', 'የክላስተር ቀለም')}
              >
                <option value="teal">{lab('Teal', 'ቱል')}</option>
                <option value="blue">{lab('Blue', 'ሰማያዊ')}</option>
                <option value="amber">{lab('Amber', 'ቢጫ')}</option>
                <option value="violet">{lab('Violet', 'ሐምራዊ')}</option>
              </select>
            ) : (
              <>
                <input
                  value={extra}
                  onChange={(event) => setExtra(event.target.value)}
                  placeholder={lab('Code · WTR', 'ኮድ · WTR')}
                  aria-label={lab('Office code', 'የጽ/ቤት ኮድ')}
                />
                <select
                  value={clusterId}
                  onChange={(event) => setClusterId(event.target.value === '' ? '' : Number(event.target.value))}
                  aria-label={lab('Office cluster', 'የጽ/ቤት ክላስተር')}
                >
                  <option value="">{lab('Cluster…', 'ክላስተር…')}</option>
                  {clusters.map((cluster) => (
                    <option key={cluster.id} value={cluster.id}>
                      {localizedText(cluster.translations, 'name', locale, cluster.name, cluster.name_am)}
                    </option>
                  ))}
                </select>
              </>
            )}
          </>
        )}
        <button type="button" className="hx-btn hx-btn-primary hx-btn-tiny" onClick={submit} disabled={!name.trim() || busy}>
          <Check size={13} /> {busy ? lab('Saving…', 'በማስቀመጥ…') : lab('Add', 'ጨምር')}
        </button>
        <button type="button" className="hx-btn hx-btn-ghost hx-btn-tiny" onClick={reset} aria-label={lab('Clear', 'አጽዳ')}>
          <X size={13} />
        </button>
      </div>

      {isMetric && units.length > 0 && (
        <div className="hx-metric-list">
          {units.map((unit) => (
            <div key={unit.id} className="hx-metric-row">
              <code>{unit.code}</code>
              <EditableText
                value={unit.label}
                ariaLabel={lab(`${unit.code} label`, `የ${unit.code} ስም`)}
                onCommit={(next) => void onUpdateMetric?.(unit.id, { label: next })}
              />
              <span className="hx-metric-symbol">{unit.symbol}</span>
              <button
                type="button"
                className="hx-manage-del"
                aria-label={lab(`Delete metric ${unit.code}`, `መለኪያ ${unit.code} አጥፋ`)}
                title={lab('Delete metric', 'መለኪያውን አጥፋ')}
                disabled={!onRemoveMetric || removingId === unit.id}
                onClick={async () => {
                  setRemovingId(unit.id)
                  await onRemoveMetric?.(unit.id)
                  setRemovingId(null)
                }}
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
      )}

      {isCluster && clusters.length > 0 && (
        <div className="hx-metric-list">
          {clusters.map((cluster) => (
            <div key={cluster.id} className="hx-metric-row">
              <i className={`hx-dot color-${cluster.color ?? 'teal'}`} />
              <EditableText
                value={cluster.name}
                ariaLabel={lab(`${cluster.name} name`, `የ${cluster.name} ስም`)}
                onCommit={(next) => void onUpdateCluster?.(cluster.id, { name: next })}
              />
              {localizedText(cluster.translations, 'name', locale, '', cluster.name_am) ? (
                <small className="hx-muted">{localizedText(cluster.translations, 'name', locale, '', cluster.name_am)}</small>
              ) : null}
              <button
                type="button"
                className="hx-manage-del"
                aria-label={lab(`Delete cluster ${cluster.name}`, `ክላስተር ${cluster.name} አጥፋ`)}
                title={lab('Delete cluster', 'ክላስተሩን አጥፋ')}
                disabled={!onRemoveCluster || removingId === cluster.id}
                onClick={async () => {
                  if (!window.confirm(lab(`Delete cluster "${cluster.name}"?`, `ክላስተሩን "${cluster.name}" ይጥፋ?`))) return
                  setRemovingId(cluster.id)
                  await onRemoveCluster?.(cluster.id)
                  setRemovingId(null)
                }}
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
      )}

      {mode === 'goal' && goals.length > 0 && (
        <div className="hx-metric-list">
          {goals.map((goal) => {
            const office = offices.find((o) => o.id === goal.office_id)
            return (
              <div key={goal.id} className="hx-metric-row">
                <code>{goal.code || `G-${goal.id}`}</code>
                <span className="hx-pill is-cluster" style={{ fontSize: '0.72rem' }}>
                  {localizedText(office?.translations, 'name', locale, office?.name || goal.office || 'Office', office?.name_am)}
                </span>
                <EditableText
                  value={goal.title || goal.goal}
                  ariaLabel={lab(`${goal.title || goal.goal} goal`, `ግብ ${goal.title || goal.goal}`)}
                  onCommit={(next) => void onUpdateGoal?.(goal.id, { goal: next, title: next })}
                />
                {localizedText(goal.translations, 'title', locale, '', goal.title_am || goal.goal_am) ? (
                  <small className="hx-muted" style={{ maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {localizedText(goal.translations, 'title', locale, '', goal.title_am || goal.goal_am)}
                  </small>
                ) : null}
                <span className="hx-metric-symbol">{goal.action_count ?? 0} {lab('jobs', 'ስራዎች')}</span>
                <button
                  type="button"
                  className="hx-manage-del"
                  aria-label={lab(`Delete goal ${goal.title || goal.goal}`, `ግብ ${goal.title || goal.goal} አጥፋ`)}
                  title={lab('Delete goal', 'ግቡን አጥፋ')}
                  disabled={!onRemoveGoal || removingId === goal.id}
                  onClick={async () => {
                    const count = goal.action_count ?? 0
                    const confirmed =
                      count > 0
                        ? window.confirm(
                            lab(
                              `Delete goal "${goal.title || goal.goal}" and its ${count} job(s)?`,
                              `ግቡን "${goal.title || goal.goal}" እና ${count} ስራዎቹን ይጥፋ?`,
                            ),
                          )
                        : window.confirm(lab(`Delete goal "${goal.title || goal.goal}"?`, `ግቡን "${goal.title || goal.goal}" ይጥፋ?`))
                    if (!confirmed) return
                    setRemovingId(goal.id)
                    await onRemoveGoal?.(goal.id, count > 0)
                    setRemovingId(null)
                  }}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            )
          })}
        </div>
      )}

      {mode === 'office' && offices.length > 0 && (
        <div className="hx-metric-list">
          {offices.map((office) => {
            const cluster = clusters.find((c) => c.id === office.cluster_id)
            return (
              <div key={office.id} className="hx-metric-row">
                <code>{office.code || `OFF${office.id}`}</code>
                <EditableText
                  value={office.name}
                  ariaLabel={lab(`${office.name} name`, `የ${office.name} ስም`)}
                  onCommit={(next) => void onUpdateOffice?.(office.id, { name: next, cluster_id: office.cluster_id })}
                />
                {cluster ? (
                  <span className={`hx-pill is-cluster color-${cluster.color ?? 'teal'}`}>
                    {localizedText(cluster.translations, 'name', locale, cluster.name, cluster.name_am)}
                  </span>
                ) : null}
                <button
                  type="button"
                  className="hx-manage-del"
                  aria-label={lab(`Delete office ${office.name}`, `ጽ/ቤት ${office.name} አጥፋ`)}
                  title={lab('Delete office', 'ጽ/ቤቱን አጥፋ')}
                  disabled={!onRemoveOffice || removingId === office.id}
                  onClick={async () => {
                    if (!window.confirm(lab(`Delete office "${office.name}"?`, `ጽ/ቤቱን "${office.name}" ይጥፋ?`))) return
                    setRemovingId(office.id)
                    await onRemoveOffice?.(office.id, true)
                    setRemovingId(null)
                  }}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            )
          })}
        </div>
      )}

      <p className="hx-manage-hint">
        {isMetric
          ? lab(
              `${units.length} metrics available. New metrics appear in every unit picker.`,
              `${units.length} መለኪያዎች አሉ። አዲስ መለኪያ በሁሉም ምርጫ ይታያል።`,
            )
          : isGoal
            ? lab(
                `${goals.length} goals registered. Goals group related jobs under an office.`,
                `${goals.length} ግቦች ተመዝግበዋል። ግቦች ተዛማጅ ስራዎችን በአንድ ጽ/ቤት ስር ይሰበስባሉ።`,
              )
            : lab(
                'Names save on blur, in place. Everything you change is written to the audit log.',
                'ስሞች ወዲያውኑ ይቀመጣሉ። የሚቀይሩት ሁሉ በምዝገባ ይመዘገባል።',
              )}
      </p>
    </div>
  )
}

/** A single-line text cell that commits on blur or Enter. */
export function EditableText({
  value,
  onCommit,
  className = '',
  ariaLabel,
  placeholder,
}: {
  value: string
  onCommit: (next: string) => void
  className?: string
  ariaLabel: string
  placeholder?: string
}) {
  return (
    <input
      key={value}
      className={`hx-manage-input ${className}`}
      defaultValue={value}
      aria-label={ariaLabel}
      placeholder={placeholder}
      onClick={(event) => event.stopPropagation()}
      onBlur={(event) => {
        const next = event.currentTarget.value.trim()
        if (next && next !== value) onCommit(next)
        else event.currentTarget.value = value
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
        if (event.key === 'Escape') {
          event.currentTarget.value = value
          event.currentTarget.blur()
        }
      }}
    />
  )
}

/** A numeric cell (target, plan) that commits on blur. */
export function EditableNumber({
  value,
  onCommit,
  className = '',
  ariaLabel,
}: {
  value: number
  onCommit: (next: number) => void
  className?: string
  ariaLabel: string
}) {
  return (
    <input
      key={value}
      type="number"
      min="0"
      step="any"
      className={`hx-manage-input is-number ${className}`}
      defaultValue={value}
      aria-label={ariaLabel}
      onClick={(event) => event.stopPropagation()}
      onBlur={(event) => {
        const next = Number(event.currentTarget.value)
        if (Number.isFinite(next) && next >= 0 && next !== value) onCommit(next)
        else event.currentTarget.value = String(value)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
        if (event.key === 'Escape') {
          event.currentTarget.value = String(value)
          event.currentTarget.blur()
        }
      }}
    />
  )
}

export interface JobDraftInput {
  goal: string
  vision?: string
  action: string
  unitCode: string
  target: number
  status: 'ON_TRACK' | 'AT_RISK' | 'LAGGING'
  executionLevel?: 'OFFICE' | 'WOREDA'
  woredaId?: number | null
  woredaIds?: number[]
  woredaCodes?: string[]
}

const FIXED_WOREDAS = Array.from({ length: 14 }, (_, i) => {
  const num = String(i + 1).padStart(2, '0')
  return { id: -(i + 1), name: `Woreda ${num}`, name_am: `ወረዳ ${num}`, code: `W${num}` }
})

/** The inline editor that adds one job to an office, right under its rows. */
export function AddJobForm({
  locale,
  officeId,
  officeName,
  goals,
  units,
  woredas = [],
  colSpan,
  defaultGoal,
  onSave,
  onCancel,
}: {
  locale: Locale
  officeId: number
  officeName: string
  goals: { id: number; title: string }[]
  units: { code: string; label: string; symbol: string }[]
  woredas?: { id: number; name: string; name_am?: string; office_id: number }[]
  colSpan: number
  defaultGoal?: string
  onSave: (officeId: number, draft: JobDraftInput) => Promise<boolean>
  onCancel: () => void
}) {
  const lab = makeLab(locale)
  const [goal, setGoal] = useState(defaultGoal ?? goals[0]?.title ?? '')
  const [vision, setVision] = useState('')
  const [action, setAction] = useState('')
  const [unitCode, setUnitCode] = useState(units[0]?.code ?? 'COUNT')
  const [target, setTarget] = useState('')
  const [status, setStatus] = useState<JobDraftInput['status']>('ON_TRACK')
  const effectiveWoredas = woredas.length > 0 ? woredas : FIXED_WOREDAS
  const usingFixedDefaults = woredas.length === 0
  const [executionLevel, setExecutionLevel] = useState<'OFFICE' | 'WOREDA'>('OFFICE')
  const [selectedWoredaIds, setSelectedWoredaIds] = useState<number[]>([])
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (defaultGoal) setGoal(defaultGoal)
  }, [defaultGoal])

  async function submit() {
    if (!action.trim() || !goal.trim() || busy) return
    if (executionLevel === 'WOREDA' && selectedWoredaIds.length === 0) return
    setBusy(true)
    const ok = await onSave(officeId, {
      goal: goal.trim(),
      vision: vision.trim() || undefined,
      action: action.trim(),
      unitCode,
      target: Number(target) || 0,
      status,
      executionLevel,
      woredaIds: executionLevel === 'WOREDA' && !usingFixedDefaults ? selectedWoredaIds : undefined,
      woredaCodes:
        executionLevel === 'WOREDA' && usingFixedDefaults
          ? effectiveWoredas.filter((w) => selectedWoredaIds.includes(w.id)).map((w) => ('code' in w ? w.code : `W${String(Math.abs(w.id)).padStart(2, '0')}`))
          : undefined,
    })
    setBusy(false)
    if (ok) onCancel()
  }

  return (
    <tr className="hx-add-row">
      <td colSpan={colSpan}>
        <div className="hx-add-form">
          <span className="hx-add-tag">{defaultGoal ? `${officeName} · ${defaultGoal}` : officeName}</span>
          {!defaultGoal && (
            <>
              <input
                list={`hx-goals-${officeId}`}
                value={goal}
                onChange={(event) => setGoal(event.target.value)}
                placeholder={lab('Goal', 'ግብ')}
                aria-label={lab('Goal', 'ግብ')}
              />
              <datalist id={`hx-goals-${officeId}`}>
                {goals.map((item) => (
                  <option key={item.id} value={item.title} />
                ))}
              </datalist>
            </>
          )}
          <input
            value={vision}
            onChange={(event) => setVision(event.target.value)}
            placeholder={lab('Objective / Vision', 'ዓላማ')}
            aria-label={lab('Objective', 'ዓላማ')}
          />
          <input
            value={action}
            onChange={(event) => setAction(event.target.value)}
            placeholder={lab('Job / Action to do *', 'የሚሰራ ስራ *')}
            aria-label={lab('Job to do', 'የሚሰራ ስራ')}
            autoFocus
            onKeyDown={(event) => {
              if (event.key === 'Enter') void submit()
              if (event.key === 'Escape') onCancel()
            }}
          />
          <AiTranslateButton
            text={action}
            entity="action"
            locale={locale}
            size="tiny"
            onApproved={(translations) => {
              if (translations.en) setAction(translations.en)
              else if (translations.am) setAction(translations.am)
            }}
          />
          <select value={unitCode} onChange={(event) => setUnitCode(event.target.value)} aria-label={lab('Metric', 'መለኪያ')}>
            {units.map((unit) => (
              <option key={unit.code} value={unit.code}>
                {unit.label}
              </option>
            ))}
          </select>
          <input
            type="number"
            min="0"
            step="any"
            value={target}
            onChange={(event) => setTarget(event.target.value)}
            placeholder={lab('Target', 'ዒላማ')}
            aria-label={lab('Target', 'ዒላማ')}
            className="is-number"
            onKeyDown={(event) => {
              if (event.key === 'Enter') void submit()
              if (event.key === 'Escape') onCancel()
            }}
          />
          <select
            value={executionLevel}
            onChange={(event) => {
              const next = event.target.value as 'OFFICE' | 'WOREDA'
              setExecutionLevel(next)
              if (next === 'OFFICE') {
                setSelectedWoredaIds([])
              }
            }}
            aria-label={lab('Execution level', 'የአፈጻጸም ደረጃ')}
          >
            <option value="OFFICE">{lab('Office level (no Woredas)', 'የጽ/ቤት ደረጃ (ወረዳ የለም)')}</option>
            <option value="WOREDA">{lab('Include Woredas', 'ወረዳዎችን ያካትታል')}</option>
          </select>
          {executionLevel === 'WOREDA' && (
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 6,
                padding: '4px 8px',
                border: '1px solid var(--hx-line)',
                borderRadius: 8,
                background: 'var(--hx-surface-soft, #f8fafc)',
              }}
            >
              <button
                type="button"
                className="hx-btn hx-btn-ghost hx-btn-tiny"
                onClick={() => setSelectedWoredaIds(effectiveWoredas.map((w) => w.id))}
              >
                {lab('All', 'ሁሉንም')}
              </button>
              <button
                type="button"
                className="hx-btn hx-btn-ghost hx-btn-tiny"
                onClick={() => setSelectedWoredaIds(effectiveWoredas.slice(0, Math.ceil(effectiveWoredas.length / 2)).map((w) => w.id))}
              >
                {lab('1st Half', '1ኛ ግማሽ')}
              </button>
              <button
                type="button"
                className="hx-btn hx-btn-ghost hx-btn-tiny"
                onClick={() => setSelectedWoredaIds(effectiveWoredas.slice(Math.ceil(effectiveWoredas.length / 2)).map((w) => w.id))}
              >
                {lab('2nd Half', '2ኛ ግማሽ')}
              </button>
              <button
                type="button"
                className="hx-btn hx-btn-ghost hx-btn-tiny"
                onClick={() => setSelectedWoredaIds([])}
              >
                {lab('None', 'ምንም')}
              </button>
              {effectiveWoredas.map((w) => {
                const checked = selectedWoredaIds.includes(w.id)
                return (
                  <label key={w.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setSelectedWoredaIds((prev) =>
                          e.target.checked ? [...prev, w.id] : prev.filter((id) => id !== w.id),
                        )
                      }
                    />
                    <span>{locale === 'am' && w.name_am ? w.name_am : w.name}</span>
                  </label>
                )
              })}
            </div>
          )}
          <select value={status} onChange={(event) => setStatus(event.target.value as JobDraftInput['status'])} aria-label={lab('Status', 'ሁኔታ')}>
            <option value="ON_TRACK">{lab('On track', 'በርቀት')}</option>
            <option value="AT_RISK">{lab('At risk', 'አደጋ ላይ')}</option>
            <option value="LAGGING">{lab('Lagging', 'ወደኋላ')}</option>
          </select>
          <button className="hx-btn hx-btn-primary hx-btn-tiny" onClick={submit} disabled={busy || !action.trim() || !goal.trim()}>
            <Check size={13} /> {busy ? lab('Adding…', 'በመጨመር…') : lab('Add Job', 'ስራ ጨምር')}
          </button>
          <button className="hx-btn hx-btn-ghost hx-btn-tiny" onClick={onCancel}>
            <X size={13} />
          </button>
        </div>
      </td>
    </tr>
  )
}

/** Inline row editor for creating a new outcome/goal under an office directly in the table. */
export function AddGoalRow({
  locale,
  officeName,
  colSpan,
  onSave,
  onCancel,
}: {
  locale: Locale
  officeName: string
  colSpan: number
  onSave: (title: string, titleAm: string, code?: string) => Promise<boolean>
  onCancel: () => void
}) {
  const lab = makeLab(locale)
  const [title, setTitle] = useState('')
  const [titleAm, setTitleAm] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit() {
    if (!title.trim() || busy) return
    setBusy(true)
    const ok = await onSave(title.trim(), titleAm.trim(), code.trim() || undefined)
    setBusy(false)
    if (ok) onCancel()
  }

  return (
    <tr className="hx-add-row">
      <td colSpan={colSpan}>
        <div className="hx-add-form is-goal-adder">
          <span className="hx-add-tag">{lab('New Goal for', 'አዲስ ግብ ለ')} {officeName}</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={lab('Goal Title (English) *', 'የግብ ስም (እንግሊዝኛ) *')}
            autoFocus
            style={{ minWidth: '180px' }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void submit()
              if (e.key === 'Escape') onCancel()
            }}
          />
          <AiTranslateButton
            text={title || titleAm}
            entity="goal"
            locale={locale}
            size="tiny"
            onApproved={(translations, detectedSource) => {
              if (translations.en && (!title || detectedSource !== 'en')) setTitle(translations.en)
              if (translations.am && (!titleAm || detectedSource !== 'am')) setTitleAm(translations.am)
            }}
          />
          <input
            value={titleAm}
            onChange={(e) => setTitleAm(e.target.value)}
            placeholder={lab('Goal Title (Amharic)', 'የግብ ስም (አማርኛ)')}
            style={{ minWidth: '160px' }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void submit()
              if (e.key === 'Escape') onCancel()
            }}
          />
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder={lab('Code (optional)', 'ኮድ (አማራጭ)')}
            style={{ width: '120px' }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void submit()
              if (e.key === 'Escape') onCancel()
            }}
          />
          <button
            type="button"
            className="hx-btn hx-btn-primary hx-btn-tiny"
            onClick={submit}
            disabled={busy || !title.trim()}
          >
            <Check size={13} /> {busy ? lab('Saving…', 'በማስቀመጥ…') : lab('Add Goal', 'ግብ ጨምር')}
          </button>
          <button type="button" className="hx-btn hx-btn-ghost hx-btn-tiny" onClick={onCancel}>
            <X size={13} />
          </button>
        </div>
      </td>
    </tr>
  )
}

/** Inline row editor for creating a new office inside a cluster directly in the table. */
export function AddOfficeRow({
  locale,
  clusterName,
  colSpan,
  onSave,
  onCancel,
}: {
  locale: Locale
  clusterName: string
  colSpan: number
  onSave: (name: string, nameAm: string, code?: string) => Promise<boolean>
  onCancel: () => void
}) {
  const lab = makeLab(locale)
  const [name, setName] = useState('')
  const [nameAm, setNameAm] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit() {
    if (!name.trim() || busy) return
    setBusy(true)
    const ok = await onSave(name.trim(), nameAm.trim(), code.trim().toUpperCase() || undefined)
    setBusy(false)
    if (ok) onCancel()
  }

  return (
    <tr className="hx-add-row">
      <td colSpan={colSpan}>
        <div className="hx-add-form is-office-adder">
          <span className="hx-add-tag">{lab('New Office in', 'አዲስ ጽ/ቤት በ')} {clusterName}</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={lab('Office Name (English) *', 'የጽ/ቤት ስም (እንግሊዝኛ) *')}
            autoFocus
            style={{ minWidth: '180px' }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void submit()
              if (e.key === 'Escape') onCancel()
            }}
          />
          <AiTranslateButton
            text={name || nameAm}
            entity="office"
            locale={locale}
            size="tiny"
            onApproved={(translations, detectedSource) => {
              if (translations.en && (!name || detectedSource !== 'en')) setName(translations.en)
              if (translations.am && (!nameAm || detectedSource !== 'am')) setNameAm(translations.am)
            }}
          />
          <input
            value={nameAm}
            onChange={(e) => setNameAm(e.target.value)}
            placeholder={lab('Office Name (Amharic)', 'የጽ/ቤት ስም (አማርኛ)')}
            style={{ minWidth: '160px' }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void submit()
              if (e.key === 'Escape') onCancel()
            }}
          />
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder={lab('Code · WTR', 'ኮድ · WTR')}
            style={{ width: '110px' }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void submit()
              if (e.key === 'Escape') onCancel()
            }}
          />
          <button
            type="button"
            className="hx-btn hx-btn-primary hx-btn-tiny"
            onClick={submit}
            disabled={busy || !name.trim()}
          >
            <Check size={13} /> {busy ? lab('Saving…', 'በማስቀመጥ…') : lab('Add Office', 'ጽ/ቤት ጨምር')}
          </button>
          <button type="button" className="hx-btn hx-btn-ghost hx-btn-tiny" onClick={onCancel}>
            <X size={13} />
          </button>
        </div>
      </td>
    </tr>
  )
}

/**
 * Modal dialog for adding a new cluster without cluttering the main table view.
 *
 * A cluster belongs to a sub-city, so when the workspace knows more than one
 * container the dialog asks which one it lands in; a single sub-city carries
 * the value silently.
 */
export function AddClusterModal({
  locale,
  subcities = [],
  onSave,
  onClose,
}: {
  locale: Locale
  subcities?: { id: number; name: string; name_am?: string; translations?: TranslationFields }[]
  onSave: (draft: ClusterDraft) => Promise<boolean>
  onClose: () => void
}) {
  const lab = makeLab(locale)
  const [name, setName] = useState('')
  const [nameAm, setNameAm] = useState('')
  const [subcityId, setSubcityId] = useState<number | ''>(subcities[0]?.id ?? '')
  const [color, setColor] = useState<NonNullable<ClusterDraft['color']>>('teal')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if ((subcityId === '' || !subcities.some((s) => s.id === subcityId)) && subcities.length > 0) {
      setSubcityId(subcities[0].id)
    }
  }, [subcities, subcityId])

  async function submit() {
    if (!name.trim() || busy) return
    setBusy(true)
    const ok = await onSave({
      name: name.trim(),
      name_am: nameAm.trim() || undefined,
      subcity_id: subcityId === '' ? undefined : Number(subcityId),
      color,
    })
    setBusy(false)
    if (ok) onClose()
  }

  return (
    <div className="hx-modal-overlay" onClick={() => !busy && onClose()}>
      <div className="hx-modal" onClick={(e) => e.stopPropagation()}>
        <div className="hx-modal-head">
          <div>
            <h3>{lab('Create New Cluster', 'አዲስ ክላስተር ፍጠር')}</h3>
            <p>{lab('Clusters group related offices together in the plan.', 'ክላስተሮች ተዛማጅ ጽ/ቤቶችን በአንድነት ይመድባሉ።')}</p>
          </div>
          <button type="button" className="hx-modal-close" onClick={onClose} aria-label={lab('Close', 'ዝጋ')}>
            <X size={16} />
          </button>
        </div>
        <div className="hx-modal-body">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
            <AiTranslateButton
              text={name || nameAm}
              entity="cluster"
              locale={locale}
              showLabel
              size="tiny"
              onApproved={(translations, detectedSource) => {
                if (translations.en && (!name || detectedSource !== 'en')) setName(translations.en)
                if (translations.am && (!nameAm || detectedSource !== 'am')) setNameAm(translations.am)
              }}
            />
          </div>
          <label className="hx-field">
            <span className="hx-field-label">{lab('Cluster Name (English) *', 'የክላስተር ስም (እንግሊዝኛ) *')}</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={lab('eg. Infrastructure Cluster', 'ምሳሌ የመሠረተ ልማት ክላስተር')}
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') void submit()
              }}
            />
          </label>
          <label className="hx-field">
            <span className="hx-field-label">{lab('Cluster Name (Amharic)', 'የክላስተር ስም (አማርኛ)')}</span>
            <input
              value={nameAm}
              onChange={(e) => setNameAm(e.target.value)}
              placeholder={lab('የክላስተሩ ስም በአማርኛ', 'የክላስተሩ ስም በአማርኛ')}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void submit()
              }}
            />
          </label>
          {subcities.length > 1 && (
            <label className="hx-field">
              <span className="hx-field-label">{lab('Sub-city', 'ክፍለ ከተማ')}</span>
              <select
                className="hx-select-input"
                value={subcityId}
                onChange={(e) => setSubcityId(e.target.value === '' ? '' : Number(e.target.value))}
              >
                {subcities.map((subcity) => (
                  <option key={subcity.id} value={subcity.id}>
                    {localizedText(subcity.translations, 'name', locale, subcity.name, subcity.name_am)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="hx-field">
            <span className="hx-field-label">{lab('Display Color Accent', 'የቀለም መለያ')}</span>
            <select
              className="hx-select-input"
              value={color}
              onChange={(e) => setColor(e.target.value as NonNullable<ClusterDraft['color']>)}
            >
              <option value="teal">{lab('Teal', 'ቱል (ነባሪ)')}</option>
              <option value="blue">{lab('Blue', 'ሰማያዊ')}</option>
              <option value="amber">{lab('Amber', 'ቢጫ')}</option>
              <option value="violet">{lab('Violet', 'ሐምራዊ')}</option>
            </select>
          </label>
        </div>
        <div className="hx-modal-foot">
          <button type="button" className="hx-btn hx-btn-ghost" onClick={onClose} disabled={busy}>
            {lab('Cancel', 'ሰርዝ')}
          </button>
          <button
            type="button"
            className="hx-btn hx-btn-primary"
            onClick={submit}
            disabled={busy || !name.trim()}
          >
            <Check size={13} /> {busy ? lab('Creating…', 'በመፍጠር ላይ…') : lab('Create Cluster', 'ክላስተር ፍጠር')}
          </button>
        </div>
      </div>
    </div>
  )
}

/** Modal dialog for adding a new metric unit without cluttering the main table view. */
export function AddMetricModal({
  locale,
  onSave,
  onClose,
}: {
  locale: Locale
  onSave: (draft: MetricDraft) => Promise<boolean>
  onClose: () => void
}) {
  const lab = makeLab(locale)
  const [code, setCode] = useState('')
  const [label, setLabel] = useState('')
  const [symbol, setSymbol] = useState('')
  const [aggregation, setAggregation] = useState<'SUM' | 'LATEST'>('SUM')
  const [busy, setBusy] = useState(false)

  async function submit() {
    if (!code.trim() || !label.trim() || busy) return
    setBusy(true)
    const ok = await onSave({
      code: code.trim().toUpperCase(),
      label: label.trim(),
      symbol: symbol.trim() || code.trim().toLowerCase(),
      aggregation,
    })
    setBusy(false)
    if (ok) onClose()
  }

  return (
    <div className="hx-modal-overlay" onClick={() => !busy && onClose()}>
      <div className="hx-modal" onClick={(e) => e.stopPropagation()}>
        <div className="hx-modal-head">
          <div>
            <h3>{lab('Create New Metric Unit', 'አዲስ የመለኪያ አሃድ')}</h3>
            <p>{lab('New metrics appear in unit selectors across all jobs.', 'አዳዲስ መለኪያዎች በሁሉም ስራዎች የመለኪያ መምረጫ ውስጥ ይታያሉ።')}</p>
          </div>
          <button type="button" className="hx-modal-close" onClick={onClose} aria-label={lab('Close', 'ዝጋ')}>
            <X size={16} />
          </button>
        </div>
        <div className="hx-modal-body">
          <label className="hx-field">
            <span className="hx-field-label">{lab('Metric Code *', 'የመለኪያ ኮድ *')}</span>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="HECTARE / KM / COUNT"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') void submit()
              }}
            />
          </label>
          <label className="hx-field">
            <span className="hx-field-label">{lab('Display Label *', 'የሚታይ ስም *')}</span>
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Hectares / Kilometers / Count"
              onKeyDown={(e) => {
                if (e.key === 'Enter') void submit()
              }}
            />
          </label>
          <label className="hx-field">
            <span className="hx-field-label">{lab('Symbol / Abbreviation', 'ምልክት / አህጽሮተ ቃል')}</span>
            <input
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              placeholder="ha / km / #"
              onKeyDown={(e) => {
                if (e.key === 'Enter') void submit()
              }}
            />
          </label>
          <label className="hx-field">
            <span className="hx-field-label">{lab('Quarter Aggregation Type', 'የሩብ ዓመት ድምር ስሌት አይነት')}</span>
            <select
              className="hx-select-input"
              value={aggregation}
              onChange={(e) => setAggregation(e.target.value as 'SUM' | 'LATEST')}
            >
              <option value="SUM">{lab('Sum (running cumulative total)', 'ድምር (የሳምንታት ድምር)')}</option>
              <option value="LATEST">{lab('Latest (most recent week value)', 'የቅርብ ጊዜ (የመጨረሻው ሳምንት ዋጋ)')}</option>
            </select>
          </label>
        </div>
        <div className="hx-modal-foot">
          <button type="button" className="hx-btn hx-btn-ghost" onClick={onClose} disabled={busy}>
            {lab('Cancel', 'ሰርዝ')}
          </button>
          <button
            type="button"
            className="hx-btn hx-btn-primary"
            onClick={submit}
            disabled={busy || !code.trim() || !label.trim()}
          >
            <Check size={13} /> {busy ? lab('Creating…', 'በመፍጠር ላይ…') : lab('Create Metric', 'መለኪያ ፍጠር')}
          </button>
        </div>
      </div>
    </div>
  )
}
