'use client'

import React, { useState, useEffect, useCallback } from 'react'
import {
  Check,
  Plus,
  X,
  Sparkles,
  Trash2,
  Building2,
  Target,
  Compass,
  ListTodo,
  Divide,
  RotateCcw,
  AlertCircle,
} from 'lucide-react'
import { formatMetricUnit, makeLab } from '@/i18n'
import type { Locale } from '@/i18n'
import type { ActionDraft, OfficeDraft } from '@/lib/schemas'

export interface PreviewRowDraft {
  id: string
  officeId: number | 'NEW'
  officeName: string
  clusterId: number
  goal: string
  goalAm?: string
  vision: string
  visionAm?: string
  action: string
  actionAm?: string
  unit_code: string
  target: number
  weekly_plans: Record<number, number>
}

export interface BuilderAction {
  id: string
  title: string
  titleAm?: string
  unit_code: string
  target: string
  weekTargets: string[] // 12 elements
  reportWeeks?: string[] // 12 elements (used in historical combined/report modes)
  executionLevel?: 'OFFICE' | 'WOREDA'
  woredaIds?: number[]
  woredaCodes?: string[]
  woredaWeekTargets?: Record<number, string[]>
}

const FIXED_WOREDAS = Array.from({ length: 14 }, (_, i) => {
  const num = String(i + 1).padStart(2, '0')
  return { id: -(i + 1), name: `Woreda ${num}`, name_am: `ወረዳ ${num}`, code: `W${num}` }
})

export interface BuilderVision {
  id: string
  title: string
  titleAm?: string
  actions: BuilderAction[]
}

export interface BuilderGoal {
  id: string
  title: string
  titleAm?: string
  visions: BuilderVision[]
}

export interface HistoricalBuilderRecord {
  officeName: string
  goal: string
  objective: string
  action: string
  unit_code: string
  target: number
  plan_values: number[]
  actual_values: number[]
}

export interface UnifiedAddRowProps {
  locale: Locale
  clusters: Array<{ id: number; name: string; name_am?: string }>
  offices: Array<{ id: number; name: string; name_am?: string; cluster_id: number }>
  goals: Array<{ id: number; title: string; title_am?: string; office_id?: number }>
  units: Array<{ code: string; label: string; symbol: string }>
  woredas?: Array<{ id: number; name: string; name_am?: string; office_id: number }>
  onSaveRows: (drafts: ActionDraft[]) => Promise<boolean>
  onCreateOffice?: (draft: OfficeDraft) => Promise<number | boolean | null>
  onCancel?: () => void
  onPreviewChange?: (drafts: PreviewRowDraft[]) => void
  quarterId?: number
  mode?: 'plan' | 'combined' | 'report'
  monthLabels?: [string, string, string]
  saveLabel?: string
  onSaveHistoricalRows?: (records: HistoricalBuilderRecord[]) => Promise<boolean>
}

function createEmptyAction(defaultUnit: string): BuilderAction {
  return {
    id: `act-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    title: '',
    unit_code: defaultUnit,
    target: '',
    weekTargets: Array(12).fill('0'),
    reportWeeks: Array(12).fill('0'),
  }
}

function createEmptyVision(defaultUnit: string): BuilderVision {
  return {
    id: `vis-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    title: '',
    actions: [createEmptyAction(defaultUnit)],
  }
}

function createEmptyGoal(defaultUnit: string, initialTitle = ''): BuilderGoal {
  return {
    id: `goal-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    title: initialTitle,
    visions: [createEmptyVision(defaultUnit)],
  }
}

export function UnifiedAddRow({
  locale,
  clusters,
  offices,
  goals: existingGoals,
  units,
  woredas = [],
  onSaveRows,
  onCreateOffice,
  onCancel,
  onPreviewChange,
  quarterId,
  mode = 'plan',
  monthLabels,
  saveLabel,
  onSaveHistoricalRows,
}: UnifiedAddRowProps) {
  const lab = makeLab(locale)
  const defaultUnit = units[0]?.code ?? 'COUNT'

  const [selectedOfficeId, setSelectedOfficeId] = useState<number | 'NEW'>(
    offices[0]?.id ?? 'NEW'
  )
  const [newOfficeName, setNewOfficeName] = useState('')
  const [newOfficeClusterId, setNewOfficeClusterId] = useState<number>(
    clusters[0]?.id ?? 1
  )

  const [goals, setGoals] = useState<BuilderGoal[]>([
    createEmptyGoal(defaultUnit),
  ])
  const [busy, setBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (clusters.length > 0 && !clusters.some((c) => c.id === newOfficeClusterId)) {
      setNewOfficeClusterId(clusters[0].id)
    }
  }, [clusters, newOfficeClusterId])

  useEffect(() => {
    if (selectedOfficeId === 'NEW' && offices.length > 0 && !newOfficeName.trim()) {
      setSelectedOfficeId(offices[0].id)
    }
  }, [offices, selectedOfficeId, newOfficeName])

  // Current office details
  const currentOfficeName =
    selectedOfficeId === 'NEW'
      ? newOfficeName.trim() || lab('New Office', 'አዲስ ጽ/ቤት')
      : offices.find((o) => o.id === selectedOfficeId)?.name || ''

  const currentClusterId =
    selectedOfficeId === 'NEW'
      ? newOfficeClusterId
      : offices.find((o) => o.id === selectedOfficeId)?.cluster_id ?? 1

  // Filter existing goals for current office
  const officeExistingGoals = existingGoals.filter(
    (g) => selectedOfficeId !== 'NEW' && g.office_id === selectedOfficeId
  )

  // --- Tree Mutators ---
  const handleAddGoal = () => {
    setGoals((prev) => [...prev, createEmptyGoal(defaultUnit)])
  }

  const handleRemoveGoal = (goalId: string) => {
    if (goals.length <= 1) return
    setGoals((prev) => prev.filter((g) => g.id !== goalId))
  }

  const handleUpdateGoalTitle = (goalId: string, title: string) => {
    setGoals((prev) =>
      prev.map((g) => (g.id === goalId ? { ...g, title } : g))
    )
  }

  const handleAddVision = (goalId: string) => {
    setGoals((prev) =>
      prev.map((g) =>
        g.id === goalId
          ? { ...g, visions: [...g.visions, createEmptyVision(defaultUnit)] }
          : g
      )
    )
  }

  const handleRemoveVision = (goalId: string, visionId: string) => {
    setGoals((prev) =>
      prev.map((g) => {
        if (g.id !== goalId) return g
        if (g.visions.length <= 1) return g
        return {
          ...g,
          visions: g.visions.filter((v) => v.id !== visionId),
        }
      })
    )
  }

  const handleUpdateVisionTitle = (
    goalId: string,
    visionId: string,
    title: string
  ) => {
    setGoals((prev) =>
      prev.map((g) => {
        if (g.id !== goalId) return g
        return {
          ...g,
          visions: g.visions.map((v) =>
            v.id === visionId ? { ...v, title } : v
          ),
        }
      })
    )
  }

  const handleAddAction = (goalId: string, visionId: string) => {
    setGoals((prev) =>
      prev.map((g) => {
        if (g.id !== goalId) return g
        return {
          ...g,
          visions: g.visions.map((v) => {
            if (v.id !== visionId) return v
            return {
              ...v,
              actions: [...v.actions, createEmptyAction(defaultUnit)],
            }
          }),
        }
      })
    )
  }

  const handleRemoveAction = (
    goalId: string,
    visionId: string,
    actionId: string
  ) => {
    setGoals((prev) =>
      prev.map((g) => {
        if (g.id !== goalId) return g
        return {
          ...g,
          visions: g.visions.map((v) => {
            if (v.id !== visionId) return v
            if (v.actions.length <= 1) return v
            return {
              ...v,
              actions: v.actions.filter((a) => a.id !== actionId),
            }
          }),
        }
      })
    )
  }

  const handleUpdateAction = (
    goalId: string,
    visionId: string,
    actionId: string,
    patch: Partial<BuilderAction>
  ) => {
    setGoals((prev) =>
      prev.map((g) => {
        if (g.id !== goalId) return g
        return {
          ...g,
          visions: g.visions.map((v) => {
            if (v.id !== visionId) return v
            return {
              ...v,
              actions: v.actions.map((a) =>
                a.id === actionId ? { ...a, ...patch } : a
              ),
            }
          }),
        }
      })
    )
  }

  // Distribute target evenly across 12 weeks so the sum always equals total.
  const handleDistributeActionTarget = (
    goalId: string,
    visionId: string,
    actionId: string,
    totalTargetStr: string
  ) => {
    const total = parseFloat(totalTargetStr) || 0
    if (total <= 0) {
      handleUpdateAction(goalId, visionId, actionId, {
        weekTargets: Array(12).fill('0'),
      })
      return
    }
    let newWeekTargets: string[]
    if (Number.isInteger(total)) {
      const base = Math.floor(total / 12)
      const remainder = total % 12
      newWeekTargets = Array.from({ length: 12 }, (_, idx) =>
        String(idx < remainder ? base + 1 : base)
      )
    } else {
      const base = Math.floor((total * 100) / 12) / 100
      const last = Math.max(0, Number((total - base * 11).toFixed(2)))
      newWeekTargets = Array.from({ length: 12 }, (_, idx) =>
        String(idx === 11 ? last : base)
      )
    }
    handleUpdateAction(goalId, visionId, actionId, {
      weekTargets: newWeekTargets,
    })
  }

  // Clear weeks for a single action (reset back to 0)
  const handleClearActionWeeks = (
    goalId: string,
    visionId: string,
    actionId: string
  ) => {
    handleUpdateAction(goalId, visionId, actionId, {
      weekTargets: Array(12).fill('0'),
      reportWeeks: Array(12).fill('0'),
    })
  }

  // Clear weeks for all actions across the entire builder
  const handleClearAllWeeks = () => {
    setGoals((prev) =>
      prev.map((g) => ({
        ...g,
        visions: g.visions.map((v) => ({
          ...v,
          actions: v.actions.map((a) => ({
            ...a,
            weekTargets: Array(12).fill('0'),
            reportWeeks: Array(12).fill('0'),
          })),
        })),
      }))
    )
  }

  // --- Real-Time Live Preview Synchronization ---
  const emitPreviews = useCallback(() => {
    if (!onPreviewChange) return

    const drafts: PreviewRowDraft[] = []
    goals.forEach((goal) => {
      const goalName =
        goal.title.trim() || lab('Draft Goal', 'ረቂቅ ግብ')
      goal.visions.forEach((vision) => {
        const visionName =
          vision.title.trim() || lab('Draft Objective', 'ረቂቅ ዓላማ')
        vision.actions.forEach((action) => {
          const actionName =
            action.title.trim() || lab('Draft Action', 'ረቂቅ ተግባር')
          const weeklyPlansMap: Record<number, number> = {}
          action.weekTargets.forEach((wt, idx) => {
            const val = parseFloat(wt)
            if (!isNaN(val)) {
              weeklyPlansMap[idx + 1] = val
            }
          })

          drafts.push({
            id: action.id,
            officeId: selectedOfficeId,
            officeName: currentOfficeName,
            clusterId: currentClusterId,
            goal: goalName,
            goalAm: goal.titleAm,
            vision: visionName,
            visionAm: vision.titleAm,
            action: actionName,
            actionAm: action.titleAm,
            unit_code: action.unit_code,
            target: parseFloat(action.target) || 0,
            weekly_plans: weeklyPlansMap,
          })
        })
      })
    })

    onPreviewChange(drafts)
  }, [
    goals,
    selectedOfficeId,
    currentOfficeName,
    currentClusterId,
    onPreviewChange,
    lab,
  ])

  useEffect(() => {
    emitPreviews()
  }, [emitPreviews])

  // --- Flattened Row Calculation for Table Matrix Rendering ---
  interface FlattenedRow {
    goal: BuilderGoal
    isFirstOfGoal: boolean
    goalSpan: number
    vision: BuilderVision
    isFirstOfVision: boolean
    visionSpan: number
    action: BuilderAction
    isFirstOfOffice: boolean
    officeSpan: number
  }

  const extraWoredasFor = (act: BuilderAction) =>
    act.executionLevel === 'WOREDA' ? (act.woredaIds?.length ?? 0) : 0

  const flattenedRows: FlattenedRow[] = []
  let isFirstOfOffice = true
  const totalOfficeSpan = goals.reduce(
    (gSum, g) =>
      gSum +
      g.visions.reduce(
        (vSum, v) => vSum + Math.max(1, v.actions.reduce((aSum, a) => aSum + 1 + extraWoredasFor(a), 0)),
        0
      ),
    0
  )

  goals.forEach((goal) => {
    const goalSpan = goal.visions.reduce(
      (vSum, v) => vSum + Math.max(1, v.actions.reduce((aSum, a) => aSum + 1 + extraWoredasFor(a), 0)),
      0
    )
    let isFirstOfGoal = true

    goal.visions.forEach((vision) => {
      const visionSpan = Math.max(1, vision.actions.reduce((aSum, a) => aSum + 1 + extraWoredasFor(a), 0))
      let isFirstOfVision = true

      vision.actions.forEach((action) => {
        flattenedRows.push({
          goal,
          isFirstOfGoal,
          goalSpan,
          vision,
          isFirstOfVision,
          visionSpan,
          action,
          isFirstOfOffice,
          officeSpan: totalOfficeSpan,
        })
        isFirstOfGoal = false
        isFirstOfVision = false
        isFirstOfOffice = false
      })
    })
  })

  // Count total actions across tree
  const totalActionsCount = flattenedRows.length

  // Check if any action exceeds its main target
  const hasAnyExceededTarget =
    mode !== 'report' &&
    flattenedRows.some((row) => {
      const targetVal = parseFloat(row.action.target) || 0
      const sumVal = row.action.weekTargets.reduce(
        (s, wt) => s + (parseFloat(wt) || 0),
        0
      )
      return targetVal > 0 && sumVal > targetVal + 0.0001
    })

  // --- Save Handler ---
  const handleSave = async () => {
    setErrorMsg(null)
    setBusy(true)
    try {
      let createdOfficeId: number | null = null
      if (selectedOfficeId === 'NEW') {
        if (!newOfficeName.trim()) {
          setErrorMsg(lab('Please enter the office name.', 'እባክዎ የጽሕፈት ቤቱን ስም ያስገቡ።'))
          setBusy(false)
          return
        }
        if (clusters.length === 0) {
          setErrorMsg(lab('Create a cluster first before adding an office.', 'ጽ/ቤት ከመጨመርዎ በፊት መጀመሪያ ክላስተር ይፍጠሩ።'))
          setBusy(false)
          return
        }
        if (onCreateOffice && !onSaveHistoricalRows) {
          const created = await onCreateOffice({
            name: newOfficeName.trim(),
            cluster_id: newOfficeClusterId,
          })
          if (!created) {
            setErrorMsg(lab('Failed to create new office.', 'ጽሕፈት ቤቱን መፍጠር አልተቻለም።'))
            setBusy(false)
            return
          }
          if (typeof created === 'number') {
            createdOfficeId = created
          }
        }
      }

      if (onSaveHistoricalRows) {
        const historicalRecords: HistoricalBuilderRecord[] = []
        for (const goal of goals) {
          const goalTitle = goal.title.trim() || lab('General Plan', 'አጠቃላይ ዕቅድ')
          for (const vision of goal.visions) {
            const visionTitle = vision.title.trim()
            for (const action of vision.actions) {
              const actionTitle = action.title.trim()
              if (!actionTitle) continue

              const targetVal = parseFloat(action.target) || 0
              const weeksSum = action.weekTargets.reduce(
                (s, wt) => s + (parseFloat(wt) || 0),
                0
              )
              if (mode !== 'report' && Math.abs(weeksSum - targetVal) > 0.0001) {
                setErrorMsg(
                  lab(
                    `The sum of all weeks (${weeksSum.toFixed(2)}) must equal the quarter target (${targetVal}) for "${actionTitle}".`,
                    `ለተግባር "${actionTitle}" የሳምንታት ድምር (${weeksSum.toFixed(2)}) ከሩብ ዓመት ዒላማ (${targetVal}) ጋር እኩል መሆን አለበት።`
                  )
                )
                setBusy(false)
                return
              }

              historicalRecords.push({
                officeName: currentOfficeName,
                goal: goalTitle,
                objective: visionTitle,
                action: actionTitle,
                unit_code: action.unit_code,
                target: targetVal,
                plan_values: action.weekTargets.map((wt) => parseFloat(wt) || 0),
                actual_values: (action.reportWeeks ?? Array(12).fill('0')).map(
                  (rw) => parseFloat(rw) || 0
                ),
              })
            }
          }
        }

        if (historicalRecords.length === 0) {
          setErrorMsg(
            lab(
              'Please enter at least one Action item title.',
              'እባክዎ ቢያንስ የአንድ ተግባር ርዕስ ያስገቡ።'
            )
          )
          setBusy(false)
          return
        }

        const success = await onSaveHistoricalRows(historicalRecords)
        if (success) {
          setGoals([createEmptyGoal(defaultUnit)])
        }
        setBusy(false)
        return
      }

      const targetOfficeId =
        typeof selectedOfficeId === 'number'
          ? selectedOfficeId
          : createdOfficeId ?? offices[0]?.id ?? 0
      if (!targetOfficeId) {
        setErrorMsg(lab('Please select or create an office first.', 'እባክዎ መጀመሪያ ጽ/ቤት ይምረጡ ወይም ይፍጠሩ።'))
        setBusy(false)
        return
      }

      const draftsToSave: ActionDraft[] = []
      for (const goal of goals) {
        const goalTitle = goal.title.trim()
        if (!goalTitle) continue

        for (const vision of goal.visions) {
          const visionTitle = vision.title.trim()

          for (const action of vision.actions) {
            const actionTitle = action.title.trim()
            if (!actionTitle) continue

            const targetVal = parseFloat(action.target) || 0
            const weeksSum = action.weekTargets.reduce(
              (s, wt) => s + (parseFloat(wt) || 0),
              0
            )

            // The 12 weekly targets must fully allocate the quarter target.
            if (Math.abs(weeksSum - targetVal) > 0.0001) {
              setErrorMsg(
                lab(
                  `The sum of all weeks (${weeksSum.toFixed(2)}) must equal the quarter target (${targetVal}) for "${actionTitle}".`,
                  `ለተግባር "${actionTitle}" የሳምንታት ድምር (${weeksSum.toFixed(2)}) ከሩብ ዓመት ዒላማ (${targetVal}) ጋር እኩል መሆን አለበት።`
                )
              )
              setBusy(false)
              return
            }

            const weeklyPlansMap: Record<number, number> = {}
            action.weekTargets.forEach((wt, idx) => {
              const val = parseFloat(wt)
              if (!isNaN(val)) {
                weeklyPlansMap[idx + 1] = val
              }
            })

            const posWoredaIds = (action.woredaIds ?? []).filter((id) => id > 0)
            const negWoredaCodes = (action.woredaIds ?? [])
              .filter((id) => id < 0)
              .map((id) => `W${String(Math.abs(id)).padStart(2, '0')}`)
            const woredaPlansPayload: Record<string, Record<string, number>> = {}
            if (action.executionLevel === 'WOREDA' && action.woredaWeekTargets) {
              for (const wid of action.woredaIds ?? []) {
                const key = wid > 0 ? String(wid) : `W${String(Math.abs(wid)).padStart(2, '0')}`
                const arr = action.woredaWeekTargets[wid]
                if (arr) {
                  const wkMap: Record<string, number> = {}
                  arr.forEach((vStr, idx) => {
                    const num = parseFloat(vStr)
                    if (!isNaN(num) && num !== 0) {
                      wkMap[String(idx + 1)] = num
                    }
                  })
                  if (Object.keys(wkMap).length > 0) {
                    woredaPlansPayload[key] = wkMap
                  }
                }
              }
            }
            draftsToSave.push({
              office_id: targetOfficeId,
              quarter_id: quarterId,
              execution_level: action.executionLevel ?? 'OFFICE',
              woreda_ids:
                action.executionLevel === 'WOREDA' && posWoredaIds.length > 0
                  ? posWoredaIds
                  : undefined,
              woreda_codes:
                action.executionLevel === 'WOREDA' && posWoredaIds.length === 0 && negWoredaCodes.length > 0
                  ? negWoredaCodes
                  : undefined,
              woreda_plans:
                action.executionLevel === 'WOREDA' && Object.keys(woredaPlansPayload).length > 0
                  ? woredaPlansPayload
                  : undefined,
              action: actionTitle,
              action_am: action.titleAm?.trim() || undefined,
              goal: goalTitle,
              goal_am: goal.titleAm?.trim() || undefined,
              vision: visionTitle || undefined,
              vision_am: vision.titleAm?.trim() || undefined,
              unit_code: action.unit_code,
              target: targetVal,
              weekly_plans: weeklyPlansMap,
            })
          }
        }
      }

      if (draftsToSave.length === 0) {
        setErrorMsg(
          lab(
            'Please fill at least one Goal and Action item title.',
            'እባክዎ ቢያንስ አንድ ግብ እና የተግባር ርዕስ ያስገቡ።'
          )
        )
        setBusy(false)
        return
      }

      const success = await onSaveRows(draftsToSave)
      if (success) {
        // Reset form to clean state
        setGoals([createEmptyGoal(defaultUnit)])
        if (onCancel) onCancel()
      } else {
        setErrorMsg(lab('Failed to save plan rows.', 'የዕቅድ ረድፎችን ማስቀመጥ አልተቻለም።'))
      }
    } catch (err: any) {
      setErrorMsg(err?.message || lab('An unexpected error occurred.', 'ያልተጠበቀ ስህተት አጋጥሟል።'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="hx-table-builder-wrapper">
      {/* Builder Header Bar */}
      <div className="hx-builder-header-bar">
        <div className="hx-builder-title-group">
          <div className="hx-builder-badge">
            <Sparkles size={14} className="hx-icon-sparkle" />
            <span>{lab('90-Day Plan Table Builder', 'የ90 ቀናት ዕቅድ ሰንጠረዥ ማዋቀሪያ')}</span>
          </div>
          <p className="hx-builder-subtitle">
            {lab(
              'Partition goals, objectives, and actions directly in the table row. Live replica rows appear on the table grid below.',
              'ግብ፣ ዓላማ እና ተግባርን በቀጥታ በሰንጠረዡ ረድፍ ላይ ይክፈሉ። የቀጥታ ረቂቅ ቅጂዎች ከታች ባለው ሰንጠረዥ ላይ ወዲያውኑ ይታያሉ።'
            )}
          </p>
        </div>

        <div className="hx-builder-header-actions">
          {hasAnyExceededTarget && (
            <span className="hx-warn-pill" title={lab('Weekly sum exceeds main target', 'የሳምንታት ድምር ከዒላማው በልጧል')}>
              <AlertCircle size={12} />
              <span>{lab('Weekly sum exceeds target!', 'የሳምንታት ድምር ከዒላማ በልጧል!')}</span>
            </span>
          )}

          <button
            type="button"
            className="hx-btn hx-btn-ghost hx-btn-sm"
            onClick={handleClearAllWeeks}
            disabled={busy}
            title={lab('Reset all 12-week values across all rows to 0', 'ሁሉንም የሳምንት እሴቶች ወደ 0 አጽዳ')}
          >
            <RotateCcw size={12} />
            <span>{lab('Clear All Weeks', 'ሳምንታትን በሙሉ አጽዳ')}</span>
          </button>

          <span className="hx-builder-row-counter">
            {totalActionsCount}{' '}
            {totalActionsCount === 1
              ? lab('row partitioned', 'የተከፈለ ረድፍ')
              : lab('rows partitioned', 'የተከፈሉ ረድፎች')}
          </span>

          {onCancel && (
            <button
              type="button"
              className="hx-btn hx-btn-ghost hx-btn-sm"
              onClick={onCancel}
              disabled={busy}
            >
              <X size={14} /> {lab('Cancel', 'ሰርዝ')}
            </button>
          )}

          <button
            type="button"
            className={`hx-btn hx-btn-primary hx-btn-sm ${hasAnyExceededTarget ? 'is-disabled' : ''}`}
            onClick={handleSave}
            disabled={busy || hasAnyExceededTarget}
            title={
              hasAnyExceededTarget
                ? lab('Cannot save: weekly sum exceeds target', 'ማስቀመጥ አይቻልም፡ የሳምንታት ድምር ከዒላማው በልጧል')
                : saveLabel || lab('Save Plan Rows', 'የዕቅድ ረድፎችን መዝግብ')
            }
          >
            <Check size={14} />{' '}
            {busy
              ? lab('Saving…', 'በማስቀመጥ ላይ…')
              : saveLabel || lab('Save Plan Rows', 'የዕቅድ ረድፎችን መዝግብ')}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="hx-builder-error-alert">
          <AlertCircle size={14} style={{ flexShrink: 0 }} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Hierarchical Table Matrix */}
      <div className="hx-builder-table-scroll">
        <table className="hx-builder-matrix-table">
          <thead>
            {/* Main Header Row */}
            <tr className="hx-matrix-th-top">
              <th rowSpan={2} className="hx-th-office" style={{ minWidth: '160px' }}>
                <div className="hx-th-flex">
                  <Building2 size={13} />
                  <span>{lab('Office', 'ቢሮ')}</span>
                </div>
              </th>
              <th rowSpan={2} className="hx-th-goal" style={{ minWidth: '170px' }}>
                <div className="hx-th-flex">
                  <Target size={13} />
                  <span>{lab('Goal', 'ግብ')}</span>
                </div>
              </th>
              <th rowSpan={2} className="hx-th-vision" style={{ minWidth: '170px' }}>
                <div className="hx-th-flex">
                  <Compass size={13} />
                  <span>{lab('Objective', 'ዓላማ')}</span>
                </div>
              </th>
              <th rowSpan={2} className="hx-th-action" style={{ minWidth: '180px' }}>
                <div className="hx-th-flex">
                  <ListTodo size={13} />
                  <span>{lab('Action Item', 'ተግባር')}</span>
                </div>
              </th>
              <th rowSpan={2} className="hx-th-unit" style={{ width: '90px' }}>
                <span>{lab('Unit', 'መለኪያ')}</span>
              </th>
              <th rowSpan={2} className="hx-th-target" style={{ width: '125px' }}>
                <span>{lab('Target', 'ዒላማ')}</span>
              </th>
              <th colSpan={4} className="hx-th-month">
                {monthLabels?.[0] || lab('Month 1', 'ወር 1')}
              </th>
              <th colSpan={4} className="hx-th-month">
                {monthLabels?.[1] || lab('Month 2', 'ወር 2')}
              </th>
              <th colSpan={4} className="hx-th-month">
                {monthLabels?.[2] || lab('Month 3', 'ወር 3')}
              </th>
              <th rowSpan={2} className="hx-th-del" style={{ width: '44px' }}>
                <span>{lab('Action', 'እርምጃ')}</span>
              </th>
            </tr>
            {/* Week Sub-Header Row */}
            <tr className="hx-matrix-th-sub">
              {Array.from({ length: 12 }, (_, i) => (
                <th key={i + 1} className="hx-th-week" style={mode === 'combined' ? { minWidth: '72px' } : undefined}>
                  <div>{lab(`W${i + 1}`, `ሳ${i + 1}`)}</div>
                  {mode === 'combined' && (
                    <div style={{ fontSize: '8.5px', color: '#0f766e', fontWeight: 700, marginTop: '1px' }}>
                      P / R
                    </div>
                  )}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {flattenedRows.map((rowItem) => {
              const {
                goal,
                isFirstOfGoal,
                goalSpan,
                vision,
                isFirstOfVision,
                visionSpan,
                action,
                isFirstOfOffice,
                officeSpan,
              } = rowItem

              const targetNum = parseFloat(action.target) || 0
              const weeksSum = action.weekTargets.reduce(
                (s, wt) => s + (parseFloat(wt) || 0),
                0
              )
              const isExceeded = targetNum > 0 && weeksSum > targetNum + 0.0001

              return (
                <React.Fragment key={`${goal.id}-${vision.id}-${action.id}`}>
                <tr className="hx-matrix-row">
                  {/* 1. Office Column (Leftmost, RowSpanning all rows under this office) */}
                  {isFirstOfOffice && (
                    <td
                      rowSpan={officeSpan}
                      className="hx-matrix-td-office"
                    >
                      <div className="hx-builder-partition-box">
                        <label className="hx-partition-label">
                          {lab('Select Office', 'ጽ/ቤት ይምረጡ')}
                        </label>
                        <select
                          className="hx-builder-input is-select"
                          value={selectedOfficeId}
                          onChange={(e) => {
                            const val = e.target.value
                            setSelectedOfficeId(val === 'NEW' ? 'NEW' : Number(val))
                          }}
                        >
                          {offices.map((off) => (
                            <option key={off.id} value={off.id}>
                              {locale === 'am' && off.name_am ? off.name_am : off.name}
                            </option>
                          ))}
                          <option value="NEW">
                            + {lab('New Office…', 'አዲስ ጽሕፈት ቤት…')}
                          </option>
                        </select>

                        {selectedOfficeId === 'NEW' && (
                          <div className="hx-new-office-subfields">
                            <input
                              className="hx-builder-input"
                              placeholder={lab('Office name…', 'የቢሮ ስም…')}
                              value={newOfficeName}
                              onChange={(e) => setNewOfficeName(e.target.value)}
                            />
                            <select
                              className="hx-builder-input is-select"
                              value={newOfficeClusterId}
                              onChange={(e) =>
                                setNewOfficeClusterId(Number(e.target.value))
                              }
                            >
                              {clusters.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {locale === 'am' && c.name_am ? c.name_am : c.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>
                    </td>
                  )}

                  {/* 2. Goal Column (RowSpanning its objectives and actions) */}
                  {isFirstOfGoal && (
                    <td
                      rowSpan={goalSpan}
                      className="hx-matrix-td-goal"
                    >
                      <div className="hx-builder-partition-box">
                        <div className="hx-partition-head">
                          <label className="hx-partition-label">
                            {lab('Goal', 'ግብ')}
                          </label>
                          {goals.length > 1 && (
                            <button
                              type="button"
                              className="hx-btn-partition-del"
                              onClick={() => handleRemoveGoal(goal.id)}
                              title={lab('Remove this goal partition', 'ይህንን ግብ አስወግድ')}
                            >
                              <X size={12} />
                            </button>
                          )}
                        </div>

                        <input
                          className="hx-builder-input is-bold"
                          placeholder={lab('Enter goal title…', 'የግብ ርዕስ ያስገቡ…')}
                          value={goal.title}
                          onChange={(e) =>
                            handleUpdateGoalTitle(goal.id, e.target.value)
                          }
                        />

                        {officeExistingGoals.length > 0 && !goal.title && (
                          <select
                            className="hx-builder-quick-select"
                            defaultValue=""
                            onChange={(e) => {
                              if (e.target.value) {
                                handleUpdateGoalTitle(goal.id, e.target.value)
                              }
                            }}
                          >
                            <option value="" disabled>
                              {lab('Pick existing goal…', 'ነባር ግብ ይምረጡ…')}
                            </option>
                            {officeExistingGoals.map((eg) => (
                              <option key={eg.id} value={eg.title}>
                                {locale === 'am' && eg.title_am ? eg.title_am : eg.title}
                              </option>
                            ))}
                          </select>
                        )}

                        {/* Button directly below the goal we just wrote */}
                        <button
                          type="button"
                          className="hx-btn-add-partition"
                          onClick={handleAddGoal}
                          title={lab('Add another goal under this office', 'ለዚህ ቢሮ ሌላ አዲስ ግብ ጨምር')}
                        >
                          <Plus size={12} />
                          <span>{lab('Add Goal', 'አዲስ ግብ')}</span>
                        </button>
                      </div>
                    </td>
                  )}

                  {/* 3. Objective Column (RowSpanning its actions) */}
                  {isFirstOfVision && (
                    <td
                      rowSpan={visionSpan}
                      className="hx-matrix-td-vision"
                    >
                      <div className="hx-builder-partition-box">
                        <div className="hx-partition-head">
                          <label className="hx-partition-label">
                            {lab('Objective', 'ዓላማ')}
                          </label>
                          {goal.visions.length > 1 && (
                            <button
                              type="button"
                              className="hx-btn-partition-del"
                              onClick={() => handleRemoveVision(goal.id, vision.id)}
                              title={lab('Remove this objective partition', 'ይህንን ዓላማ አስወግድ')}
                            >
                              <X size={12} />
                            </button>
                          )}
                        </div>

                        <input
                          className="hx-builder-input"
                          placeholder={lab('Enter objective…', 'ዓላማ ያስገቡ…')}
                          value={vision.title}
                          onChange={(e) =>
                            handleUpdateVisionTitle(goal.id, vision.id, e.target.value)
                          }
                        />

                        {/* Button directly below the objective we just wrote */}
                        <button
                          type="button"
                          className="hx-btn-add-partition"
                          onClick={() => handleAddVision(goal.id)}
                          title={lab('Add another objective under this goal', 'ለዚህ ግብ ሌላ አዲስ ዓላማ ጨምር')}
                        >
                          <Plus size={12} />
                          <span>{lab('Add Objective', 'አዲስ ዓላማ')}</span>
                        </button>
                      </div>
                    </td>
                  )}

                  {/* 4. Action Item Column */}
                  <td className="hx-matrix-td-action">
                    <div className="hx-builder-partition-box">
                      <div className="hx-partition-head">
                        <label className="hx-partition-label">
                          {lab('Action Item', 'ተግባር')}
                        </label>
                      </div>

                      <input
                        className="hx-builder-input"
                        placeholder={lab('Enter action…', 'ተግባር ያስገቡ…')}
                        value={action.title}
                        onChange={(e) =>
                          handleUpdateAction(goal.id, vision.id, action.id, {
                            title: e.target.value,
                          })
                        }
                      />

                      {(() => {
                        const dbOfficeWoredas =
                          typeof selectedOfficeId === 'number'
                            ? woredas.filter((w) => w.office_id === selectedOfficeId)
                            : []
                        const officeWoredas = dbOfficeWoredas.length > 0 ? dbOfficeWoredas : FIXED_WOREDAS
                        const execLevel = action.executionLevel ?? 'OFFICE'
                        const selWids = action.woredaIds ?? []
                        const halfIdx = Math.ceil(officeWoredas.length / 2)
                        const syncWoredaSums = (nextIds: number[], nextTargets: Record<number, string[]> = action.woredaWeekTargets ?? {}) => {
                          const sumWeeks = Array.from({ length: 12 }, (_, wIdx) => {
                            const total = nextIds.reduce((s, wid) => {
                              const v = parseFloat(nextTargets[wid]?.[wIdx] ?? '0')
                              return s + (isNaN(v) ? 0 : v)
                            }, 0)
                            return String(total)
                          })
                          const grandTotal = sumWeeks.reduce((s, v) => s + (parseFloat(v) || 0), 0)
                          return {
                            weekTargets: sumWeeks,
                            target: nextIds.length > 0 && grandTotal > 0 ? String(grandTotal) : action.target,
                          }
                        }
                        return (
                          <div style={{ display: 'grid', gap: 4, marginTop: 4 }}>
                            <select
                              className="hx-builder-input is-select"
                              value={execLevel}
                              onChange={(e) => {
                                const next = e.target.value as 'OFFICE' | 'WOREDA'
                                handleUpdateAction(goal.id, vision.id, action.id, {
                                  executionLevel: next,
                                  woredaIds: next === 'WOREDA' ? (action.woredaIds ?? []) : undefined,
                                })
                              }}
                              aria-label={lab('Execution level', 'የአፈጻጸም ደረጃ')}
                            >
                              <option value="OFFICE">{lab('Office level (no Woredas)', 'የጽ/ቤት ደረጃ (ወረዳ የለም)')}</option>
                              <option value="WOREDA">{lab('Include Woredas', 'ወረዳዎችን ያካትታል')}</option>
                            </select>
                            {execLevel === 'WOREDA' && (
                              <div
                                style={{
                                  display: 'flex',
                                  flexWrap: 'wrap',
                                  gap: 4,
                                  padding: '4px 6px',
                                  border: '1px solid var(--hx-line)',
                                  borderRadius: 6,
                                  background: 'var(--hx-surface-soft, #f8fafc)',
                                  fontSize: 11,
                                }}
                              >
                                <button
                                  type="button"
                                  className="hx-btn hx-btn-ghost hx-btn-tiny"
                                  onClick={() => {
                                    const nextIds = officeWoredas.map((w) => w.id)
                                    handleUpdateAction(goal.id, vision.id, action.id, {
                                      woredaIds: nextIds,
                                      ...syncWoredaSums(nextIds),
                                    })
                                  }}
                                >
                                  {lab('All', 'ሁሉንም')}
                                </button>
                                <button
                                  type="button"
                                  className="hx-btn hx-btn-ghost hx-btn-tiny"
                                  onClick={() => {
                                    const nextIds = officeWoredas.slice(0, halfIdx).map((w) => w.id)
                                    handleUpdateAction(goal.id, vision.id, action.id, {
                                      woredaIds: nextIds,
                                      ...syncWoredaSums(nextIds),
                                    })
                                  }}
                                >
                                  {lab('1st Half', '1ኛ ግማሽ')}
                                </button>
                                <button
                                  type="button"
                                  className="hx-btn hx-btn-ghost hx-btn-tiny"
                                  onClick={() => {
                                    const nextIds = officeWoredas.slice(halfIdx).map((w) => w.id)
                                    handleUpdateAction(goal.id, vision.id, action.id, {
                                      woredaIds: nextIds,
                                      ...syncWoredaSums(nextIds),
                                    })
                                  }}
                                >
                                  {lab('2nd Half', '2ኛ ግማሽ')}
                                </button>
                                <button
                                  type="button"
                                  className="hx-btn hx-btn-ghost hx-btn-tiny"
                                  onClick={() =>
                                    handleUpdateAction(goal.id, vision.id, action.id, {
                                      woredaIds: [],
                                    })
                                  }
                                >
                                  {lab('None', 'ምንም')}
                                </button>
                                {officeWoredas.map((w) => {
                                  const checked = selWids.includes(w.id)
                                  return (
                                    <label
                                      key={w.id}
                                      style={{ display: 'inline-flex', alignItems: 'center', gap: 3, cursor: 'pointer' }}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={(e) => {
                                          const nextIds = e.target.checked
                                            ? [...selWids, w.id]
                                            : selWids.filter((id) => id !== w.id)
                                          handleUpdateAction(goal.id, vision.id, action.id, {
                                            woredaIds: nextIds,
                                            ...syncWoredaSums(nextIds),
                                          })
                                        }}
                                      />
                                      <span>{locale === 'am' && w.name_am ? w.name_am : w.name}</span>
                                    </label>
                                  )
                                })}
                              </div>
                            )}
                          </div>
                        )
                      })()}

                      {/* Button directly below the action we just wrote */}
                      <button
                        type="button"
                        className="hx-btn-add-partition"
                        onClick={() => handleAddAction(goal.id, vision.id)}
                        title={lab('Add another action under this objective', 'ለዚህ ዓላማ ሌላ አዲስ ተግባር ጨምር')}
                      >
                        <Plus size={12} />
                        <span>{lab('Add Action', 'አዲስ ተግባር')}</span>
                      </button>
                    </div>
                  </td>

                  {/* 5. Unit Column */}
                  <td className="hx-matrix-td-unit">
                    <select
                      className="hx-builder-input is-select"
                      value={action.unit_code}
                      onChange={(e) =>
                        handleUpdateAction(goal.id, vision.id, action.id, {
                          unit_code: e.target.value,
                        })
                      }
                    >
                      {units.map((u) => {
                        const localizedLabel =
                          formatMetricUnit(u.code, locale) ||
                          formatMetricUnit(u.symbol, locale) ||
                          formatMetricUnit(u.label, locale) ||
                          u.label
                        return (
                          <option key={u.code} value={u.code}>
                            {localizedLabel}
                          </option>
                        )
                      })}
                    </select>
                  </td>

                  {/* 6. Target Column (Quarterly Target + Split + Clear + Live Sum Indicator) */}
                  <td className="hx-matrix-td-target">
                    <div className="hx-target-input-wrap">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        disabled={mode === 'report'}
                        className="hx-builder-input is-num"
                        placeholder="0"
                        value={action.target}
                        onChange={(e) =>
                          handleUpdateAction(goal.id, vision.id, action.id, {
                            target: e.target.value,
                          })
                        }
                      />

                      {/* Quick Action Buttons: Split & Clear */}
                      {mode !== 'report' && (
                        <div className="hx-target-btn-row">
                          <button
                            type="button"
                            className="hx-btn-distribute-quick"
                            onClick={() =>
                              handleDistributeActionTarget(
                                goal.id,
                                vision.id,
                                action.id,
                                action.target
                              )
                            }
                            title={lab(
                              'Distribute target evenly across 12 weeks',
                              'ዒላማውን በ12 ሳምንታት እኩል አካፍል'
                            )}
                          >
                            <Divide size={10} />
                            <span>{lab('Split', 'አካፍል')}</span>
                          </button>

                          <button
                            type="button"
                            className="hx-btn-clear-quick"
                            onClick={() =>
                              handleClearActionWeeks(goal.id, vision.id, action.id)
                            }
                            title={lab(
                              'Clear weekly values for this action (reset to 0)',
                              'የዚህን ተግባር ሳምንታት ወደ 0 አጽዳ'
                            )}
                          >
                            <RotateCcw size={10} />
                            <span>{lab('Clear', 'አጽዳ')}</span>
                          </button>
                        </div>
                      )}

                      {/* Real-time Summation Status Indicator */}
                      {targetNum > 0 && mode !== 'report' && (
                        <div
                          className={
                            isExceeded
                              ? 'hx-sum-exceeded-badge'
                              : 'hx-sum-valid-badge'
                          }
                          title={
                            isExceeded
                              ? lab(
                                  'Sum of weeks exceeds target!',
                                  'የሳምንታት ድምር ከዒላማው በልጧል!'
                                )
                              : lab('Total weekly plan vs target', 'ሳምንታዊ ድምር ከዒላማ ጋር')
                          }
                        >
                          {isExceeded && <AlertCircle size={9} />}
                          <span>
                            {weeksSum.toFixed(1)} / {targetNum}
                          </span>
                        </div>
                      )}
                    </div>
                  </td>

                  {/* 7. 12-Week Grid Columns */}
                  {Array.from({ length: 12 }, (_, wIdx) => {
                    const planVal = action.weekTargets[wIdx] ?? '0'
                    const reportVal = (action.reportWeeks ?? [])[wIdx] ?? '0'

                    return (
                      <td key={wIdx + 1} className="hx-matrix-td-week">
                        {mode === 'combined' ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '2px',
                                background: 'rgba(15, 118, 110, 0.06)',
                                borderRadius: '4px',
                                padding: '1px 3px',
                                border: isExceeded ? '1px solid #ef4444' : '1px solid rgba(15, 118, 110, 0.25)',
                              }}
                              title={`${lab('Week', 'ሳምንት')} ${wIdx + 1} ${lab('Plan Target', 'የታቀደ ዒላማ')}`}
                            >
                              <span style={{ fontSize: '9px', fontWeight: 800, color: '#0f766e', width: '12px', flexShrink: 0, userSelect: 'none' }}>
                                P:
                              </span>
                              <input
                                type="number"
                                min="0"
                                step="any"
                                className={`hx-builder-week-input ${isExceeded ? 'is-exceeded' : ''}`}
                                style={{ height: '22px', border: 'none', background: 'transparent', textAlign: 'right', fontWeight: 700 }}
                                value={planVal}
                                onChange={(e) => {
                                  const updated = [...action.weekTargets]
                                  updated[wIdx] = e.target.value
                                  handleUpdateAction(goal.id, vision.id, action.id, {
                                    weekTargets: updated,
                                  })
                                }}
                              />
                            </div>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '2px',
                                background: 'rgba(22, 163, 74, 0.06)',
                                borderRadius: '4px',
                                padding: '1px 3px',
                                border: '1px solid rgba(22, 163, 74, 0.25)',
                              }}
                              title={`${lab('Week', 'ሳምንት')} ${wIdx + 1} ${lab('Execution Report', 'የአፈጻጸም ሪፖርት')}`}
                            >
                              <span style={{ fontSize: '9px', fontWeight: 800, color: '#16a34a', width: '12px', flexShrink: 0, userSelect: 'none' }}>
                                R:
                              </span>
                              <input
                                type="number"
                                min="0"
                                step="any"
                                className="hx-builder-week-input"
                                style={{ height: '22px', border: 'none', background: 'transparent', textAlign: 'right', fontWeight: 700 }}
                                value={reportVal}
                                onChange={(e) => {
                                  const updated = [...(action.reportWeeks ?? Array(12).fill('0'))]
                                  updated[wIdx] = e.target.value
                                  handleUpdateAction(goal.id, vision.id, action.id, {
                                    reportWeeks: updated,
                                  })
                                }}
                              />
                            </div>
                          </div>
                        ) : mode === 'report' ? (
                          <input
                            type="number"
                            min="0"
                            step="any"
                            className="hx-builder-week-input"
                            value={reportVal}
                            onChange={(e) => {
                              const updated = [...(action.reportWeeks ?? Array(12).fill('0'))]
                              updated[wIdx] = e.target.value
                              handleUpdateAction(goal.id, vision.id, action.id, {
                                reportWeeks: updated,
                              })
                            }}
                          />
                        ) : (
                          <input
                            type="number"
                            min="0"
                            step="any"
                            className={`hx-builder-week-input ${isExceeded ? 'is-exceeded' : ''}`}
                            value={planVal}
                            onChange={(e) => {
                              const val = e.target.value
                              const updated = [...action.weekTargets]
                              updated[wIdx] = val
                              handleUpdateAction(goal.id, vision.id, action.id, {
                                weekTargets: updated,
                              })
                            }}
                          />
                        )}
                      </td>
                    )
                  })}

                  {/* 8. Delete Action Column */}
                  <td className="hx-matrix-td-del">
                    {vision.actions.length > 1 && (
                      <button
                        type="button"
                        className="hx-matrix-del-btn"
                        onClick={() =>
                          handleRemoveAction(goal.id, vision.id, action.id)
                        }
                        title={lab('Delete this action row', 'ይህንን ተግባር ሰርዝ')}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </td>
                </tr>
                {action.executionLevel === 'WOREDA' &&
                  (action.woredaIds?.length ?? 0) > 0 &&
                  (() => {
                    const dbOfficeWoredas =
                      typeof selectedOfficeId === 'number'
                        ? woredas.filter((w) => w.office_id === selectedOfficeId)
                        : []
                    const pool = dbOfficeWoredas.length > 0 ? dbOfficeWoredas : FIXED_WOREDAS
                    const selectedWoredas = pool.filter((w) => action.woredaIds?.includes(w.id))
                    return selectedWoredas.map((wItem) => {
                      const wArr = action.woredaWeekTargets?.[wItem.id] ?? Array(12).fill('0')
                      const wSum = wArr.reduce((s, v) => s + (parseFloat(v) || 0), 0)
                      return (
                        <tr key={`${action.id}-woreda-${wItem.id}`} className="hx-woreda-subrow">
                          <td className="hx-matrix-td-action">
                            <span style={{ fontWeight: 600, fontSize: 12 }}>
                              ↳ {locale === 'am' && wItem.name_am ? wItem.name_am : wItem.name}
                            </span>
                          </td>
                          <td className="hx-matrix-td-unit" style={{ fontSize: 11, color: '#64748b' }}>
                            {formatMetricUnit(action.unit_code, locale)}
                          </td>
                          <td className="hx-matrix-td-target" style={{ textAlign: 'right', fontWeight: 700, fontSize: 12 }}>
                            {wSum}
                          </td>
                          {Array.from({ length: 12 }, (_, wIdx) => (
                            <td key={wIdx} className="hx-matrix-td-week">
                              <input
                                type="number"
                                min="0"
                                step="any"
                                className="hx-builder-week-input"
                                value={wArr[wIdx] ?? '0'}
                                onChange={(e) => {
                                  const nextWArr = [...wArr]
                                  nextWArr[wIdx] = e.target.value
                                  const nextMap = {
                                    ...(action.woredaWeekTargets ?? {}),
                                    [wItem.id]: nextWArr,
                                  }
                                  const ids = action.woredaIds ?? []
                                  const sumWeeks = Array.from({ length: 12 }, (_, wi) =>
                                    String(
                                      ids.reduce((s, wid) => {
                                        const v = parseFloat(nextMap[wid]?.[wi] ?? '0')
                                        return s + (isNaN(v) ? 0 : v)
                                      }, 0),
                                    ),
                                  )
                                  const grandTotal = sumWeeks.reduce((s, v) => s + (parseFloat(v) || 0), 0)
                                  handleUpdateAction(goal.id, vision.id, action.id, {
                                    woredaWeekTargets: nextMap,
                                    weekTargets: sumWeeks,
                                    target: String(grandTotal),
                                  })
                                }}
                              />
                            </td>
                          ))}
                          <td className="hx-matrix-td-del" />
                        </tr>
                      )
                    })
                  })()}
              </React.Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
