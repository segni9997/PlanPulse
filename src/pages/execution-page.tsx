'use client'

/**
 * Weekly execution grid.
 *
 * The layout follows the paper plan the offices already use: cluster, office
 * and goal are merged cells, then WoW %, a pace forecast, the quarter plan,
 * the unit and the month, and finally the twelve week columns. Only the week
 * the calendar says is open can take input; everything else is history.
 *
 * The office cell doubles as the collapse/expand control: one click folds the
 * whole office down to a single aggregate row.
 */

import { formatCycleLabel, formatCycleSubtitle, formatMetricUnit, localizedText, makeLab, weekMark } from '@/i18n'
import type { Locale, TranslationFields } from '@/i18n'
import { formatCalendarDate } from '@/lib/ethiopian'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  ChevronsUpDown,
  CircleAlert,
  Copy,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Send,
  Settings2,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { PlanImportModal } from '@/components/execution/plan-import-modal'
import {
  AddClusterModal,
  AddGoalRow,
  AddJobForm,
  AddMetricModal,
  AddOfficeRow,
  EditGoalModal,
  EditableNumber,
  EditableText,
  type JobDraftInput,
} from '@/components/execution/modals'
import { UnifiedAddRow, type PreviewRowDraft } from '@/components/execution/unified-add-row'
import { ExecutionToolbar, type ViewScope } from '@/components/execution/execution-toolbar'
import { WeekLockBanner } from '@/components/execution/week-lock-banner'
import { ExecutionTableHead } from '@/components/execution/execution-table-head'
import { ExecutionFooter } from '@/components/execution/execution-footer'
import { Pagination } from '@/components/ui/pagination'
import { fmt, paceOf, valuesOf, wowAt } from '@/utils/plan-calculations'
import { matchesSearch, useWorkspace } from '@/components/workspace-provider'
import { errorMessage } from '@/api/client'
import {
  useListActionsQuery,
  useListWeeksQuery,
  useMigrateQuarterPlanMutation,
  usePlanSubmissionsQuery,
  usePlanningCalendarQuery,
  useSaveActualsMutation,
  useSaveWoredaEntriesMutation,
  useSubmitPlanMutation,
  useAmendPlanMutation,
} from '@/api/hadaf-api'
import type { ActionRow, ActualBulkInput, WeekCell, WeekInfo } from '@/lib/types'

const STATUS_CLASS: Record<string, string> = {
  DRAFT: 'is-draft',
  SUBMITTED: 'is-submitted',
  APPROVED: 'is-approved',
  REJECTED: 'is-returned',
  EMPTY: 'is-empty',
}

/** Dates follow the reader's calendar: Ethiopian for Amharic, Gregorian otherwise. */
function shortDate(value: string | null | undefined, locale: Locale): string {
  return formatCalendarDate(value, locale)
}

/**
 * The pace forecast column is switched off for now. Set this to true to bring
 * the header and its three cell variants back; nothing else needs to change.
 */
const SHOW_FORECAST = false

interface GoalGroup {
  id: number
  code?: string
  goal: string
  goalAm: string
  rows: ActionRow[]
  translations: TranslationFields
}

interface OfficeBlock {
  id: number
  office: string
  officeAm: string
  cluster: string
  clusterAm: string
  color: string
  goals: GoalGroup[]
  rows: ActionRow[]
  collapsed: boolean
  translations: TranslationFields
}

interface ClusterBlock {
  id: number
  name: string
  nameAm: string
  color: string
  offices: OfficeBlock[]
  span: number
  translations: TranslationFields
}

export function PlanExecutionView({
  locale,
  isPlanMode = false,
}: {
  locale: Locale
  isPlanMode?: boolean
}) {
  const {
    bootstrap,
    rows: allRows,
    visibleRows,
    filters,
    setFilters,
    pending,
    setCell,
    discard,
    save,
    submitWeek,
    dirtyCount,
    saving,
    can,
    currentWeek,
    isSuperAdmin,
    subcities,
    saveCluster,
    removeCluster,
    saveOffice,
    createOfficeWithId,
    removeOffice,
    addMetric,
    editAction,
    removeAction,
    addAction,
    goals,
    createGoal,
    removeGoal,
    renameGoal,
    notify,
  } = useWorkspace()
  const [selectedPlanQuarterId, setSelectedPlanQuarterId] = useState<number | null>(null)
  const { data: planningCalendar } = usePlanningCalendarQuery(undefined, { skip: !isPlanMode })
  const planQuarters = (planningCalendar?.years ?? []).flatMap((year) =>
    year.quarters.map((quarter) => ({ ...quarter, fiscalYear: year.year })),
  )
  const planQuarterId = isPlanMode ? selectedPlanQuarterId ?? bootstrap?.quarter.id : bootstrap?.quarter.id
  const selectedPlanQuarter = planQuarters.find((quarter) => quarter.id === planQuarterId)
  const isCurrentPlanQuarter = planQuarterId === bootstrap?.quarter.id
  const { data: selectedPlanActionData } = useListActionsQuery(
    planQuarterId ? { quarter: planQuarterId } : undefined,
    { skip: !isPlanMode || !planQuarterId || isCurrentPlanQuarter },
  )
  const { data: selectedPlanWeekData } = useListWeeksQuery(
    planQuarterId ? { quarter: planQuarterId } : undefined,
    { skip: !isPlanMode || !planQuarterId || isCurrentPlanQuarter },
  )
  const { data: planSubmissionData } = usePlanSubmissionsQuery(
    planQuarterId ? { quarter_id: planQuarterId } : undefined,
  )
  const [submitPlanMutation, { isLoading: isPlanSubmitting }] = useSubmitPlanMutation()
  const [amendPlanMutation, { isLoading: isPlanAmending }] = useAmendPlanMutation()
  const [savePlanValues, { isLoading: isPlanSaving }] = useSaveActualsMutation()
  const [saveWoredaEntries, { isLoading: isWoredaSaving }] = useSaveWoredaEntriesMutation()
  const [expandedWoredaRows, setExpandedWoredaRows] = useState<Record<number, boolean>>({})
  const [woredaDrafts, setWoredaDrafts] = useState<Record<string, number>>({})
  const woredaDirtyCount = Object.keys(woredaDrafts).length
  const totalDirtyCount = dirtyCount + woredaDirtyCount

  function woredasForOffice(officeId: number) {
    return (bootstrap?.woredas ?? []).filter((w) => w.office_id === officeId)
  }

  function rowWoredasForAction(row: ActionRow) {
    if (row.execution_level !== 'WOREDA' && !row.has_woreda_breakdown) {
      return []
    }
    const officeWoredas = woredasForOffice(row.office_id)
    const activated = row.activated_woreda_ids ?? []
    if (activated.length > 0) {
      const idSet = new Set(activated)
      const matched = officeWoredas.filter((w) => idSet.has(w.id))
      if (matched.length > 0) return matched
    }
    return officeWoredas
  }

  function woredaCellValue(row: ActionRow, woredaId: number, weekId: number, sequence: number, mode: 'plan' | 'actual'): number {
    const key = `${row.id}:${woredaId}:${weekId}`
    const draftMatchesMode = (isPlanMode && mode === 'plan') || (!isPlanMode && mode === 'actual')
    if (draftMatchesMode && woredaDrafts[key] !== undefined) return woredaDrafts[key]
    const entry = row.woreda_entries?.find((e) => e.woreda_id === woredaId)
    const cw = entry?.weeks.find((item) => item.sequence === sequence)
    return mode === 'plan' ? (cw?.planned ?? 0) : (cw?.actual ?? 0)
  }

  function woredaRowSumForWeek(row: ActionRow, weekId: number, sequence: number, mode: 'plan' | 'actual'): number {
    return rowWoredasForAction(row).reduce(
      (sum, w) => sum + woredaCellValue(row, w.id, weekId, sequence, mode),
      0,
    )
  }

  function woredaRowTotalPlan(row: ActionRow): number {
    return rowWoredasForAction(row).reduce(
      (sum, w) =>
        sum +
        weeks.reduce((wSum, wk) => wSum + woredaCellValue(row, w.id, wk.id, wk.sequence, 'plan'), 0),
      0,
    )
  }

  async function handleSaveWoredaRow(targetActionId?: number) {
    const entries = Object.entries(woredaDrafts).filter(([key]) => {
      if (!targetActionId) return true
      return Number(key.split(':')[0]) === targetActionId
    })
    if (entries.length === 0) return
    const items = entries.map(([key, val]) => {
      const [actionId, woredaId, weekId] = key.split(':').map(Number)
      return isPlanMode
        ? { action_id: actionId, woreda_id: woredaId, week_id: weekId, planned_value: val }
        : { action_id: actionId, woreda_id: woredaId, week_id: weekId, actual_value: val }
    })
    try {
      const res = await saveWoredaEntries({ items }).unwrap()
      setWoredaDrafts((prev) => {
        if (!targetActionId) return {}
        const next = { ...prev }
        for (const k of Object.keys(next)) {
          if (Number(k.split(':')[0]) === targetActionId) delete next[k]
        }
        return next
      })
      notify(
        lab(
          `Saved ${res.saved} Woreda cell(s) and updated parent totals.`,
          `${res.saved} የወረዳ ሕዋሶች ተቀምጠው የላይኛው ድምር ተዘምኗል።`,
        ),
      )
    } catch (cause) {
      notify(errorMessage(cause))
    }
  }

  const historicalWeeks: WeekInfo[] = (selectedPlanWeekData?.weeks ?? []).map((week) => {
    const month = selectedPlanQuarter?.months.find((item) => item.id === week.month_id)
    return {
      id: week.id,
      sequence: week.sequence,
      month_id: week.month_id ?? month?.id ?? 0,
      month: month?.name ?? week.month,
      month_am: month?.name_am ?? '',
      month_translations: {},
      month_week: week.month_week,
      starts_on: week.starts_on,
      ends_on: week.ends_on,
      deadline: week.deadline,
      state: week.state,
      is_closed: week.is_closed,
      is_locked: week.is_locked,
    }
  })
  const weeks =
    isPlanMode && planQuarterId && !isCurrentPlanQuarter ? historicalWeeks : bootstrap?.weeks ?? []
  const [focusWeek, setFocusWeek] = useState(currentWeek || 1)
  const [viewScope, setViewScope] = useState<ViewScope>('overall')
  const [collapsed, setCollapsed] = useState<Record<number, boolean>>({})
  const [manage, setManage] = useState(() => Boolean(isPlanMode))
  const [previewDrafts, setPreviewDrafts] = useState<PreviewRowDraft[]>([])
  const effectiveManage = isPlanMode && isCurrentPlanQuarter ? manage : false
  const [addJobFor, setAddJobFor] = useState<{ officeId: number; defaultGoal?: string } | null>(null)
  const [addGoalFor, setAddGoalFor] = useState<number | null>(null)
  const [addOfficeFor, setAddOfficeFor] = useState<number | null>(null)
  const [showAddClusterModal, setShowAddClusterModal] = useState(false)
  const [showAddMetricModal, setShowAddMetricModal] = useState(false)
  const [showImportModal, setShowImportModal] = useState(false)
  const [firstOfficeClusterId, setFirstOfficeClusterId] = useState<number>(0)
  const [firstOfficeName, setFirstOfficeName] = useState('')
  const [firstOfficeNameAm, setFirstOfficeNameAm] = useState('')
  const [firstOfficeCode, setFirstOfficeCode] = useState('')
  const [firstOfficeBusy, setFirstOfficeBusy] = useState(false)
  const [editingGoal, setEditingGoal] = useState<{
    id: number
    title: string
    title_am?: string
    code?: string
    action_count?: number
  } | null>(null)
  const [goalTitle, setGoalTitle] = useState('')
  const [goalTitleAm, setGoalTitleAm] = useState('')
  const [goalBusy, setGoalBusy] = useState(false)
  const [assigningWoredas, setAssigningWoredas] = useState<{
    row: ActionRow
    level: 'OFFICE' | 'WOREDA'
    selectedIds: number[]
  } | null>(null)
  const [assignBusy, setAssignBusy] = useState(false)
  const [migrateOpen, setMigrateOpen] = useState(false)
  const [migrateSourceQuarterId, setMigrateSourceQuarterId] = useState<number | undefined>(undefined)
  const [migrateMode, setMigrateMode] = useState<'whole' | 'partial'>('whole')
  const [migrateSelectedIds, setMigrateSelectedIds] = useState<number[]>([])
  const [migrateQuarterPlan, migrateState] = useMigrateQuarterPlanMutation()
  const { data: migrateSourceData } = useListActionsQuery(
    { quarter: migrateSourceQuarterId },
    { skip: !migrateOpen || !migrateSourceQuarterId },
  )
  const [clusterOffset, setClusterOffset] = useState(0)
  const EXEC_PAGE_SIZE = 3
  const tableRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setClusterOffset(0)
  }, [filters.cluster, filters.office, filters.subcity, filters.search, filters.status, planQuarterId])

  useEffect(() => {
    if (editingGoal) {
      setGoalTitle(editingGoal.title)
      setGoalTitleAm(editingGoal.title_am ?? '')
    }
  }, [editingGoal])

  useEffect(() => {
    setFocusWeek(currentWeek)
  }, [currentWeek])

  useEffect(() => {
    if (isPlanMode && selectedPlanQuarterId === null && bootstrap?.quarter.id) {
      setSelectedPlanQuarterId(bootstrap.quarter.id)
    }
  }, [bootstrap?.quarter.id, isPlanMode, selectedPlanQuarterId])

  const lab = makeLab(locale)
  const editable = can('WEEKLY_ACTUAL', 'CREATE', 'UPDATE')
  const canEditPast = can('WEEKLY_ACTUAL', 'EDIT_PAST')
  const canSubmit = can('WEEKLY_ACTUAL', 'SUBMIT')
  const canManageStructure = can('ORG_STRUCTURE', 'CREATE', 'UPDATE', 'DELETE')
  const canManagePlan = can('PLAN', 'CREATE', 'UPDATE', 'DELETE')
  const canSubmitPlan = can('PLAN', 'SUBMIT') || can('PLAN', 'UPDATE')
  const manageable = canManageStructure || canManagePlan
  const quarterPlanSubmissions =
    planSubmissionData?.results.filter((submission) => submission.quarter_id === planQuarterId) ?? []
  const pendingPlanCount = quarterPlanSubmissions.filter((submission) => submission.status === 'PENDING').length
  const approvedPlanCount = quarterPlanSubmissions.filter((submission) => submission.status === 'APPROVED').length

  const focusInfo = weeks.find((week) => week.sequence === focusWeek) ?? weeks[0]
  const focusState = focusInfo?.state ?? 'closed'
  const focusLocked = Boolean(focusInfo?.is_locked)
  const openWeek = weeks.find((week) => week.state === 'open')
  const nextOpen = openWeek ? weeks.find((week) => week.sequence === openWeek.sequence + 1) : undefined

  const focusedMonthWeeks = focusInfo ? weeks.filter((week) => week.month_id === focusInfo.month_id) : []
  const focusedMonthSequences = new Set(focusedMonthWeeks.map((week) => week.sequence))
  const visibleWeeks = isPlanMode ? weeks : focusedMonthWeeks
  const showClusterColumn = viewScope !== 'office'

  const monthLabel = (week?: (typeof weeks)[number]) =>
    week ? localizedText(week.month_translations, 'name', locale, week.month, week.month_am) : '—'
  const toolbarBootstrap =
    bootstrap && isPlanMode && selectedPlanQuarter
      ? {
          ...bootstrap,
          quarter: {
            id: selectedPlanQuarter.id,
            label: selectedPlanQuarter.label,
            cycle_label: selectedPlanQuarter.cycle_label,
            sequence: selectedPlanQuarter.sequence,
            start_date: selectedPlanQuarter.start_date,
            end_date: selectedPlanQuarter.end_date,
            weeks: selectedPlanQuarter.weeks,
          },
          weeks,
        }
      : bootstrap

  const userOffice = bootstrap?.offices.find((office) => office.id === bootstrap?.user.office_id)
  const sourceRows =
    isPlanMode && !isCurrentPlanQuarter
      ? (selectedPlanActionData?.rows ?? []).filter(
          (row) =>
            (filters.office === 'all' || row.office_id === filters.office) &&
            (filters.cluster === 'all' || row.cluster_id === filters.cluster) &&
            (filters.subcity === 'all' ||
              bootstrap?.clusters.some(
                (cluster) => cluster.id === row.cluster_id && cluster.subcity_id === filters.subcity,
              )) &&
            matchesSearch(row, filters.search),
        )
      : visibleRows

  const rows = useMemo(() => {
    if (viewScope === 'office' && userOffice) return sourceRows.filter((row) => row.office_id === userOffice.id)
    if (viewScope === 'cluster' && userOffice) return sourceRows.filter((row) => row.cluster_id === userOffice.cluster_id)
    return sourceRows
  }, [sourceRows, viewScope, userOffice])

  const clusters = useMemo<ClusterBlock[]>(() => {
    const rawClusters = bootstrap?.clusters ?? []
    const rawOffices = bootstrap?.offices ?? []

    const selectedClusterId = filters.cluster ? Number(filters.cluster) : null
    const selectedOfficeId = filters.office ? Number(filters.office) : null
    const scopedClusterId = viewScope === 'cluster' && userOffice ? userOffice.cluster_id : null
    const scopedOfficeId = viewScope === 'office' && userOffice ? userOffice.id : null

    const effectiveOfficeId = selectedOfficeId ?? scopedOfficeId
    const effectiveClusterId =
      selectedClusterId ??
      scopedClusterId ??
      (effectiveOfficeId ? rawOffices.find((o) => o.id === effectiveOfficeId)?.cluster_id ?? null : null)

    const byCluster = new Map<number, ClusterBlock>()

    rawClusters.forEach((c) => {
      if (effectiveClusterId && c.id !== effectiveClusterId) return
      byCluster.set(c.id, {
        id: c.id,
        name: c.name,
        nameAm: c.name_am,
        color: c.color,
        offices: [],
        span: 0,
        translations: c.translations ?? {},
      })
    })

    rawOffices.forEach((o) => {
      if (effectiveClusterId && o.cluster_id !== effectiveClusterId) return
      if (effectiveOfficeId && o.id !== effectiveOfficeId) return
      let cluster = byCluster.get(o.cluster_id)
      if (!cluster) {
        const found = rawClusters.find((c) => c.id === o.cluster_id)
        cluster = {
          id: o.cluster_id,
          name: found?.name || `Cluster ${o.cluster_id}`,
          nameAm: found?.name_am || '',
          color: found?.color || 'blue',
          offices: [],
          span: 0,
          translations: found?.translations ?? {},
        }
        byCluster.set(o.cluster_id, cluster)
      }
      cluster.offices.push({
        id: o.id,
        office: o.name,
        officeAm: o.name_am,
        cluster: cluster.name,
        clusterAm: cluster.nameAm,
        color: cluster.color,
        goals: [],
        rows: [],
        collapsed: Boolean(collapsed[o.id]),
        translations: o.translations ?? {},
      })
    })

    goals.forEach((g) => {
      for (const cluster of byCluster.values()) {
        const office = cluster.offices.find((item) => item.id === g.office_id)
        if (office) {
          if (!office.goals.some((item) => item.id === g.id)) {
            office.goals.push({
              id: g.id,
              code: g.code,
              goal: g.title || g.goal,
              goalAm: g.title_am || g.goal_am || '',
              rows: [],
              translations: g.translations ?? {},
            })
          }
        }
      }
    })

    rows.forEach((row) => {
      let cluster = byCluster.get(row.cluster_id)
      if (!cluster) {
        cluster = {
          id: row.cluster_id,
          name: row.cluster,
          nameAm: row.cluster_am,
          color: row.cluster_color,
          offices: [],
          span: 0,
          translations: row.translations?.cluster ?? {},
        }
        byCluster.set(row.cluster_id, cluster)
      }
      let office = cluster.offices.find((item) => item.id === row.office_id)
      if (!office) {
        office = {
          id: row.office_id,
          office: row.office,
          officeAm: row.office_am,
          cluster: row.cluster,
          clusterAm: row.cluster_am,
          color: row.cluster_color,
          goals: [],
          rows: [],
          collapsed: Boolean(collapsed[row.office_id]),
          translations: row.translations?.office ?? {},
        }
        cluster.offices.push(office)
      }
      office.rows.push(row)
      let goal = office.goals.find((item) => item.id === row.goal_id)
      if (goal) {
        goal.rows.push(row)
        if (row.goal && !goal.goal) goal.goal = row.goal
        if (row.goal_am && !goal.goalAm) goal.goalAm = row.goal_am
        if (row.code && !goal.code) goal.code = row.code
      } else {
        office.goals.push({
          id: row.goal_id,
          code: row.code,
          goal: row.goal,
          goalAm: row.goal_am,
          rows: [row],
          translations: row.translations?.goal ?? {},
        })
      }
    })

    let list = [...byCluster.values()]
    if (filters.search && !manage) {
      list = list
        .map((cluster) => ({
          ...cluster,
          offices: cluster.offices.filter((o) => o.rows.length > 0),
        }))
        .filter((cluster) => cluster.offices.length > 0)
    }

    list.sort((a, b) => a.name.localeCompare(b.name))
    list.forEach((cluster) => {
      cluster.offices.sort((a, b) => a.office.localeCompare(b.office))
      cluster.span = cluster.offices.reduce((sum, office) => {
        if (office.collapsed) return sum + 1
        if (office.goals.length === 0) return sum + 1
        return (
          sum +
          office.goals.reduce((gSum, g) => {
            const extraWoredaRows = g.rows.reduce(
              (wSum, r) => wSum + (expandedWoredaRows[r.id] ? (bootstrap?.woredas ?? []).filter((w) => w.office_id === r.office_id).length : 0),
              0,
            )
            return gSum + Math.max(1, g.rows.length + extraWoredaRows)
          }, 0)
        )
      }, 0)
    })
    return list
  }, [bootstrap, rows, goals, collapsed, filters, viewScope, userOffice, manage, expandedWoredaRows])

  const orderedRows = useMemo(
    () => clusters.flatMap((cluster) => cluster.offices.flatMap((office) => (office.collapsed ? [] : office.rows))),
    [clusters],
  )

  const unattachedPreviews = isPlanMode
    ? previewDrafts.filter(
        (p) =>
          p.officeId === 'NEW' &&
          !clusters.some((c) => c.offices.some((o) => o.office.toLowerCase() === p.officeName.toLowerCase())),
      )
    : []

  const columnCount =
    (showClusterColumn ? 1 : 0) +
    6 +
    visibleWeeks.length +
    (!isPlanMode ? 2 : 0) +
    (SHOW_FORECAST ? 1 : 0) +
    (effectiveManage ? 1 : 0)

  const totalTarget = rows.reduce(
    (sum, row) =>
      sum +
      row.weeks.reduce(
        (planned, week) =>
          planned + Number(pending[`${row.id}:${week.sequence}`]?.planned ?? week.planned ?? 0),
        0,
      ),
    0,
  )
  const totalActual = rows.reduce((sum, row) => sum + valuesOf(row).reduce((inner, value) => inner + value, 0), 0)
  const completion = totalTarget ? Math.round((totalActual / totalTarget) * 1000) / 10 : 0

  const openWeeks = useMemo(() => new Set(weeks.filter((w) => w.state === 'open').map((w) => w.sequence)), [weeks])
  const openOfficeDrafts = rows.reduce((sum, row) => {
    return sum + row.weeks.reduce((wSum, cell) => {
      return wSum + (openWeeks.has(cell.sequence) && ['DRAFT', 'REJECTED'].includes(cell.status) ? 1 : 0)
    }, 0)
  }, 0)

  function moveFocus(rowId: number, sequence: number, delta: number) {
    const index = orderedRows.findIndex((row) => row.id === rowId)
    const next = orderedRows[index + delta]
    if (!next) return
    const input = tableRef.current?.querySelector<HTMLInputElement>(
      `input[data-cell="${next.id}-${sequence}"]`,
    )
    if (input) {
      input.focus()
      input.select()
    }
  }

  function mutationAllowed(cell: WeekCell): boolean {
    if (!editable) return false
    if (cell.locked) return false
    if (cell.state === 'upcoming') return false
    if (cell.state === 'closed') return canEditPast
    if (cell.status === 'SUBMITTED' || cell.status === 'APPROVED') return canEditPast || isSuperAdmin
    return true
  }

  const STATUS_CYCLE: Record<string, ActionRow['status']> = {
    ON_TRACK: 'AT_RISK',
    AT_RISK: 'LAGGING',
    LAGGING: 'ON_TRACK',
  }

  function renameCluster(id: number, next: string) {
    void saveCluster({ id, name: next })
  }

  function renameOffice(id: number, next: string) {
    const office = bootstrap?.offices.find((item) => item.id === id)
    void saveOffice({ id, name: next, cluster_id: office?.cluster_id })
  }

  function deleteCluster(cluster: ClusterBlock) {
    if (!window.confirm(`Delete cluster "${cluster.name}" and its ${cluster.offices.length} office(s)?`)) return
    void removeCluster(cluster.id)
  }

  async function handleAddOffice(clusterId: number, name: string, nameAm: string, code?: string) {
    return saveOffice({
      name,
      name_am: nameAm || undefined,
      code,
      cluster_id: clusterId,
    })
  }

  async function handleAddGoal(officeId: number, title: string, titleAm: string, code?: string) {
    return createGoal({
      office_id: officeId,
      quarter_id: planQuarterId,
      title,
      title_am: titleAm || undefined,
      code,
    })
  }

  async function handleSaveGoal() {
    if (!editingGoal || !goalTitle.trim() || goalBusy) return
    setGoalBusy(true)
    const ok = await renameGoal(editingGoal.id, {
      title: goalTitle.trim(),
      goal: goalTitle.trim(),
      title_am: goalTitleAm.trim() || undefined,
      goal_am: goalTitleAm.trim() || undefined,
    })
    setGoalBusy(false)
    if (ok) setEditingGoal(null)
  }

  async function handleDeleteGoal() {
    if (!editingGoal || goalBusy) return
    const hasActions = (editingGoal.action_count ?? 0) > 0
    if (
      !window.confirm(
        hasActions
          ? `Delete goal "${editingGoal.title}" and its ${editingGoal.action_count} job(s)?`
          : `Delete goal "${editingGoal.title}"?`,
      )
    )
      return
    setGoalBusy(true)
    const ok = await removeGoal(editingGoal.id, hasActions)
    setGoalBusy(false)
    if (ok) setEditingGoal(null)
  }

  function cycleStatus(row: ActionRow) {
    void editAction(row.id, { status: STATUS_CYCLE[row.status] ?? 'ON_TRACK' })
  }

  function deleteJob(row: ActionRow) {
    const hasValues = row.weeks.some((cell) => cell.has_record)
    const question = hasValues
      ? `Delete “${row.action}” and its weekly records?`
      : `Delete “${row.action}”?`
    if (!window.confirm(question)) return
    void removeAction(row.id, hasValues)
  }

  function deleteOffice(office: OfficeBlock) {
    if (!window.confirm(`Delete ${office.office} and its ${office.rows.length} job(s)?`)) return
    void removeOffice(office.id, true)
  }

  async function saveJob(officeId: number, draft: JobDraftInput) {
    return addAction(
      {
        office_id: officeId,
        execution_level: draft.executionLevel ?? 'OFFICE',
        woreda_id: draft.executionLevel === 'WOREDA' ? draft.woredaId ?? null : null,
        woreda_ids: draft.executionLevel === 'WOREDA' ? draft.woredaIds : undefined,
        woreda_codes: draft.executionLevel === 'WOREDA' ? draft.woredaCodes : undefined,
        goal: draft.goal,
        vision: draft.vision,
        action: draft.action,
        unit_code: draft.unitCode,
        target: draft.target,
        status: draft.status,
        quarter_id: planQuarterId,
      },
      (newId) => {
        if (draft.executionLevel === 'WOREDA') {
          setExpandedWoredaRows((prev) => ({ ...prev, [newId]: true }))
        }
      },
    )
  }

  async function savePlanGrid(): Promise<boolean> {
    const planRows = isCurrentPlanQuarter ? allRows : (selectedPlanActionData?.rows ?? [])
    if (isPlanMode) {
      const mismatch = planRows.find((row) => {
        const sum = row.weeks.reduce((total, week) => {
          const pendingPlanned = pending[`${row.id}:${week.sequence}`]?.planned
          return total + Number(pendingPlanned !== undefined ? pendingPlanned : week.planned ?? 0)
        }, 0)
        return Math.abs(sum - Number(row.target)) > 0.015
      })
      if (mismatch) {
        const sum = mismatch.weeks.reduce((total, week) => {
          const pendingPlanned = pending[`${mismatch.id}:${week.sequence}`]?.planned
          return total + Number(pendingPlanned !== undefined ? pendingPlanned : week.planned ?? 0)
        }, 0)
        notify(
          lab(
            `${mismatch.action}: weekly plan total ${fmt(sum)} must equal the quarter target ${fmt(mismatch.target)}.`,
            `${mismatch.action}: የሳምንታዊ ዕቅድ ድምር ${fmt(sum)} ከሩብ ዓመት ዒላማ ${fmt(mismatch.target)} ጋር እኩል መሆን አለበት።`,
          ),
        )
        return false
      }
    }
    const planRowsById = new Map(planRows.map((row) => [row.id, row]))
    const activeRowsById = new Map(allRows.map((row) => [row.id, row]))
    const items = new Map<string, ActualBulkInput['items'][number]>()
    let unresolved = 0

    const getItem = (actionId: number, weekId: number) => {
      const key = `${actionId}:${weekId}`
      let item = items.get(key)
      if (!item) {
        item = { action_id: actionId, week_id: weekId }
        items.set(key, item)
      }
      return item
    }

    Object.entries(pending).forEach(([key, cell]) => {
      const [actionId, sequence] = key.split(':').map(Number)
      if (!planRowsById.has(actionId) && !activeRowsById.has(actionId)) {
        return
      }
      const fallbackWeekId = weeks.find((item) => item.sequence === sequence)?.id
      if (cell.planned !== undefined) {
        const weekId =
          planRowsById.get(actionId)?.weeks.find((item) => item.sequence === sequence)?.week_id ??
          activeRowsById.get(actionId)?.weeks.find((item) => item.sequence === sequence)?.week_id ??
          fallbackWeekId
        if (!weekId) unresolved += 1
        else getItem(actionId, weekId).planned_value = cell.planned
      }
      if (cell.value !== undefined || cell.remark !== undefined) {
        const weekId =
          activeRowsById.get(actionId)?.weeks.find((item) => item.sequence === sequence)?.week_id ??
          planRowsById.get(actionId)?.weeks.find((item) => item.sequence === sequence)?.week_id ??
          fallbackWeekId
        if (!weekId) unresolved += 1
        else {
          const item = getItem(actionId, weekId)
          if (cell.value !== undefined) item.actual_value = cell.value
          if (cell.remark !== undefined) item.variance_remark = cell.remark
        }
      }
    })

    if (unresolved > 0) {
      notify(
        lab(
          `${unresolved} draft value(s) could not be matched to a week. They were kept unsaved.`,
          `${unresolved} ረቂቅ እሴቶች ከሳምንት ጋር ሊያያዙ አልቻሉም። ሳይቀመጡ ተጠብቀዋል።`,
        ),
      )
      return false
    }
    if (items.size === 0) {
      notify(lab('There is nothing to save yet.', 'እስካሁን የሚቀመጥ ነገር የለም።'))
      return false
    }

    try {
      const result = await savePlanValues({ items: [...items.values()] }).unwrap()
      discard()
      notify(
        lab(
          `${result.saved} plan cell(s) saved as draft.`,
          `${result.saved} የዕቅድ ሕዋሶች በረቂቅነት ተቀምጠዋል።`,
        ),
      )
      return true
    } catch (cause) {
      notify(errorMessage(cause))
      return false
    }
  }

  function cellInput(row: ActionRow, cell: WeekCell, readOnlyWoredaSum = false) {
    const key = `${row.id}:${cell.sequence}`
    const draft = pending[key]

    if (isPlanMode) {
      const planDraft = draft?.planned
      const planValue = planDraft !== undefined ? planDraft : (cell.planned || 0)
      const planAllowed = canManagePlan && !readOnlyWoredaSum
      return (
        <div className="hx-plan-cell-inner is-plan-target-cell">
          <input
            key={`plan-${cell.sequence}`}
            data-cell={`${row.id}-${cell.sequence}`}
            className={`hx-plan-input is-plan-target ${planDraft !== undefined ? 'is-dirty' : ''} ${!planAllowed ? 'is-locked' : ''}`}
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            aria-label={`${row.action} · ${weekMark(locale, cell.sequence)} ${lab('plan target', 'የዕቅድ ዒላማ')}`}
            value={planValue === 0 && planDraft === undefined ? '' : planValue}
            placeholder="0"
            disabled={!planAllowed}
            onChange={(event) =>
              setCell(row.id, cell.sequence, {
                planned: Number(event.target.value),
              })
            }
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === 'ArrowDown') {
                event.preventDefault()
                moveFocus(row.id, cell.sequence, 1)
              }
              if (event.key === 'ArrowUp') {
                event.preventDefault()
                moveFocus(row.id, cell.sequence, -1)
              }
            }}
          />
        </div>
      )
    }

    const value = draft?.value !== undefined ? draft.value : cell.actual
    const allowed = mutationAllowed(cell) && !readOnlyWoredaSum
    const lockedReason = !editable
      ? lab('Your role cannot enter weekly actuals.', 'ሚናዎ ሳምንታዊ እውነተኛ አሃዞችን ማስገባት አይችልም።')
      : cell.locked
        ? lab(
            `Week ${cell.sequence} is locked. Unlock it in the reporting calendar to enter values.`,
            `ሳምንት ${cell.sequence} ተቆልፏል። እሴቶችን ለማስገባት በሪፖርት የቀን መርሃግብሩ ውስጥ ይክፈቱት።`,
          )
        : cell.state === 'upcoming'
          ? lab(
              `Week ${cell.sequence} opens on ${shortDate(cell.opens_on, locale)}.`,
              `ሳምንት ${cell.sequence} በ${shortDate(cell.opens_on, locale)} ይከፈታል።`,
            )
          : cell.state === 'closed'
            ? lab(
                `Week ${cell.sequence} is closed. Ask for the “Edit past weeks” permission to correct it.`,
                `ሳምንት ${cell.sequence} ተዘግቷል። ለማስተካከል “ያለፉ ሳምንቶችን አርትዕ” ፈቃድ ይጠይቁ።`,
              )
            : cell.status === 'SUBMITTED'
              ? lab(
                  'Waiting for review. Correcting it needs the “Edit past weeks” permission.',
                  'ለግምገማ በመጠበቅ ላይ። ለማስተካከል “ያለፉ ሳምንቶችን አርትዕ” ፈቃድ ያስፈልጋል።',
                )
              : cell.status === 'APPROVED'
                ? lab(
                    'Approved and frozen. Correcting it needs the “Edit past weeks” permission.',
                    'ጸድቆ ተቆልፏል። ለማስተካከል “ያለፉ ሳምንቶችን አርትዕ” ፈቃድ ያስፈልጋል።',
                  )
                : ''
    const pastTitle =
      cell.state === 'closed'
        ? lab(
            `Past week ${cell.sequence} · saving sends it back to draft for review`,
            `ያለፈ ሳምንት ${cell.sequence} · ማስቀመጥ እንደገና ረቂቅ አድርጎ ለግምገማ ይልካል`,
          )
        : lab(
            'Approved value · saving sends it back to draft for review',
            'የጸደቀ እሴት · ማስቀመጥ እንደገና ረቂቅ አድርጎ ለግምገማ ይልካል',
          )

    return (
      <div className="hx-plan-cell-inner">
        <div
          className="hx-week-plan-banner"
          title={lab(`Planned for Week ${cell.sequence}: ${cell.planned ?? 0}`, `ለሳምንት ${cell.sequence} የታቀደ: ${cell.planned ?? 0}`)}
        >
          {cell.planned ?? 0}
        </div>
        <input
          key={cell.sequence}
          data-cell={`${row.id}-${cell.sequence}`}
          className={`hx-plan-input ${STATUS_CLASS[cell.status]} ${draft ? 'is-dirty' : ''} ${!allowed ? 'is-locked' : ''} ${allowed && (cell.state === 'closed' || cell.status === 'SUBMITTED' || cell.status === 'APPROVED') ? 'is-past' : ''}`}
          type="number"
          min="0"
          step="any"
          inputMode="decimal"
          aria-label={`${row.action} · ${weekMark(locale, cell.sequence)} ${lab('actual', 'እውነተኛ')}`}
          value={value === 0 && !draft && cell.status === 'EMPTY' ? '' : value}
          placeholder={cell.state === 'upcoming' ? '—' : cell.status === 'EMPTY' ? '·' : undefined}
          disabled={!allowed}
          title={
            !allowed
              ? lockedReason
              : cell.state === 'closed' || cell.status === 'SUBMITTED' || cell.status === 'APPROVED'
                ? pastTitle
                : lab(
                    `Week ${cell.sequence} · ${shortDate(cell.deadline, locale)} deadline`,
                    `ሳምንት ${cell.sequence} · የመጨረሻ ጊዜ ${shortDate(cell.deadline, locale)}`,
                  )
          }
          onChange={(event) =>
            setCell(row.id, cell.sequence, {
              value: Number(event.target.value),
              remark: pending[key]?.remark ?? cell.remark ?? '',
            })
          }
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === 'ArrowDown') {
              event.preventDefault()
              moveFocus(row.id, cell.sequence, 1)
            }
            if (event.key === 'ArrowUp') {
              event.preventDefault()
              moveFocus(row.id, cell.sequence, -1)
            }
          }}
        />
      </div>
    )
  }

  function resetAddForms() {
    setAddJobFor(null)
    setAddGoalFor(null)
    setAddOfficeFor(null)
  }

  function groupPreviewsByGoal(previews: PreviewRowDraft[]): Record<string, PreviewRowDraft[]> {
    const map: Record<string, PreviewRowDraft[]> = {}
    for (const item of previews) {
      const key = item.goal || lab('General Operations', 'አጠቃላይ አፈጻጸም')
      if (!map[key]) map[key] = []
      map[key].push(item)
    }
    return map
  }

  function renderPreviewRow({
    draft,
    isFirstRowOfOffice = false,
    clusterCellNode = null,
    officeCellNode = null,
    goalCellNode = null,
  }: {
    draft: PreviewRowDraft
    isFirstRowOfOffice?: boolean
    clusterCellNode?: React.ReactNode
    officeCellNode?: React.ReactNode
    goalCellNode?: React.ReactNode
  }) {
    return (
      <tr key={`live-preview-${draft.id}`} className="hx-plan-row is-live-preview">
        {isFirstRowOfOffice ? clusterCellNode : null}
        {isFirstRowOfOffice ? officeCellNode : null}
        {goalCellNode}
        {/* Vision Column */}
        <td className="hx-plan-vision is-preview-cell">
          <span>{draft.vision || '—'}</span>
        </td>
        {/* Action Item Column */}
        <td className="hx-plan-action is-preview-cell">
          <div className="hx-preview-badge">
            <Sparkles size={11} className="hx-pulse" /> {lab('Live Preview', 'የቀጥታ ረቂቅ')}
          </div>
          <div className="hx-plan-title">
            <span className="hx-status-dot is-on" />
            <div>
              <strong>{draft.action || lab('Draft action…', 'ረቂቅ ተግባር…')}</strong>
              <small className="hx-muted">DRAFT-REPLICA</small>
            </div>
          </div>
        </td>
        {/* Unit Column */}
        <td className="hx-plan-unit is-preview-cell">
          {formatMetricUnit(draft.unit_code, locale)}
        </td>
        {/* Quarter Target */}
        <td className="hx-plan-num is-preview-cell">
          <strong>{fmt(draft.target)}</strong> <small>{formatMetricUnit(draft.unit_code, locale)}</small>
        </td>
        {!isPlanMode && <td className="hx-plan-comparison">—</td>}
        {/* Week Cells */}
        {visibleWeeks.map((w) => {
          const planVal = draft.weekly_plans[w.sequence] || 0
          return (
            <td key={w.sequence} className="hx-plan-cell is-preview-week-cell">
              <div className="hx-plan-cell-inner">
                <span className="hx-preview-plan-target">🎯 {planVal}</span>
              </div>
            </td>
          )
        })}
        {!isPlanMode && <td className="hx-plan-num hx-plan-wow">—</td>}
        {SHOW_FORECAST && (
          <td className="hx-plan-pace-col">
            <span className="hx-muted">—</span>
          </td>
        )}
        {effectiveManage && (
          <td className="hx-plan-actions-cell is-preview-cell">
            <span className="hx-pill is-preview-pill">{lab('Preview', 'ቅድመ እይታ')}</span>
          </td>
        )}
      </tr>
    )
  }

  return (
    <section className="hx-section">
      <div className="hx-section-head">
        <div>
          <div className="hx-eyebrow">
            {isPlanMode
              ? lab('90-Day Plan Baseline', 'የ90 ቀናት እቅድ መነሻ')
              : formatCycleSubtitle(bootstrap?.quarter, bootstrap?.fiscal_year, locale)}
          </div>
          <h1>{isPlanMode ? lab('90-Day Plan', 'የ90 ቀናት እቅድ') : lab('Weekly execution', 'ሳምንታዊ አፈጻጸም')}</h1>
          <p>
            {isPlanMode
              ? lab(
                  'Define weekly plan targets across all 3 months for the quarter. Submit once as the baseline for execution.',
                  'ለሩብ ዓመቱ በ3ቱም ወራት ሳምንታዊ የዕቅድ ኢላማዎችን ይመዝግቡ። ለአፈጻጸም መነሻነት አንድ ጊዜ ይረከባል።',
                )
              : lab(
                  'Record the open week and review the closed ones. Monitor attainment against weekly, monthly, and quarterly targets.',
                  'ክፍት የሆነውን ሳምንት ይመዝግቡ፤ የተዘጉትንም ይገምግሙ። አፈጻጸምን ከሳምንታዊ፣ ወርሃዊ እና የሩብ ዓመት ዕቅዶች ጋር ያወዳድሩ።',
                )}
          </p>
        </div>
        <div className="hx-head-actions">
          {isPlanMode && (
            <select
              className="hx-builder-input is-select"
              style={{ width: '220px', minWidth: '180px' }}
              aria-label={lab('Plan quarter', 'የዕቅድ ሩብ ዓመት')}
              value={planQuarterId ?? ''}
              disabled={dirtyCount > 0}
              title={dirtyCount > 0 ? lab('Save or discard changes before switching quarters.', 'ሩብ ዓመት ከመቀየርዎ በፊት ለውጦቹን ያስቀምጡ ወይም ይተዉ።') : undefined}
              onChange={(event) => setSelectedPlanQuarterId(Number(event.target.value))}
            >
              {planQuarters.map((quarter) => (
                <option key={quarter.id} value={quarter.id}>
                  {quarter.fiscalYear} {quarter.label}
                </option>
              ))}
            </select>
          )}
          {isPlanMode && manageable && isCurrentPlanQuarter && (
            <button
              className={`hx-btn ${effectiveManage ? 'hx-btn-primary' : 'hx-btn-ghost'}`}
              onClick={() => {
                setManage((value) => !value)
                resetAddForms()
                if (manage) setPreviewDrafts([])
              }}
              aria-pressed={effectiveManage}
            >
              <Settings2 size={15} />{' '}
              {effectiveManage ? lab('Done managing', 'አስተዳደር ተጠናቅቋል') : lab('Manage in place', 'በዚህ ላይ አስተዳድር')}
            </button>
          )}
          {isPlanMode && canManagePlan && (
            <>
              {planQuarters.some((q) => q.id !== planQuarterId) && (
                <button
                  type="button"
                  className="hx-btn hx-btn-ghost"
                  onClick={() => {
                    const prevList = planQuarters.filter((q) => q.id !== planQuarterId)
                    const currentIdx = planQuarters.findIndex((q) => q.id === planQuarterId)
                    const fallbackPrev =
                      currentIdx > 0 ? planQuarters[currentIdx - 1] : prevList[0]
                    setMigrateSourceQuarterId(fallbackPrev?.id)
                    setMigrateMode('whole')
                    setMigrateSelectedIds([])
                    setMigrateOpen(true)
                  }}
                  title={lab('Migrate Goals, Objectives & Actions from a previous quarter', 'ግብ፣ ዓላማ እና ተግባርን ካለፈው ሩብ ዓመት አምጣ')}
                >
                  <Copy size={15} /> {lab('Migrate from Previous', 'ካለፈው ሩብ ዓመት አምጣ')}
                </button>
              )}
              <button
                className="hx-btn hx-btn-ghost"
                onClick={() => setShowImportModal(true)}
                disabled={dirtyCount > 0}
                title={lab('Import plan via Excel template or past quarter', 'በExcel ቅጽ ወይም ካለፈው ሩብ ዓመት እቅድ አስመጣ')}
              >
                <Upload size={15} /> {lab('Import Plan', 'እቅድ አስመጣ')}
              </button>
            </>
          )}
          {isPlanMode && canSubmitPlan && (
            <button
              className="hx-btn hx-btn-primary"
              onClick={async () => {
                const quarterId = planQuarterId
                if (!quarterId) return
                if (isPlanMode) {
                  const validationRows = isCurrentPlanQuarter ? allRows : (selectedPlanActionData?.rows ?? [])
                  const mismatch = validationRows.find((row) => {
                    const sum = row.weeks.reduce((total, week) => {
                      const pendingPlanned = pending[`${row.id}:${week.sequence}`]?.planned
                      return total + Number(pendingPlanned !== undefined ? pendingPlanned : week.planned ?? 0)
                    }, 0)
                    return Math.abs(sum - Number(row.target)) > 0.015
                  })
                  if (mismatch) {
                    const sum = mismatch.weeks.reduce((total, week) => {
                      const pendingPlanned = pending[`${mismatch.id}:${week.sequence}`]?.planned
                      return total + Number(pendingPlanned !== undefined ? pendingPlanned : week.planned ?? 0)
                    }, 0)
                    notify(
                      lab(
                        `${mismatch.action}: weekly plan total ${fmt(sum)} must equal the quarter target ${fmt(mismatch.target)}.`,
                        `${mismatch.action}: የሳምንታዊ ዕቅድ ድምር ${fmt(sum)} ከሩብ ዓመት ዒላማ ${fmt(mismatch.target)} ጋር እኩል መሆን አለበት።`,
                      ),
                    )
                    return
                  }
                }
                if (dirtyCount > 0) {
                  const saved = await savePlanGrid()
                  if (!saved) return
                }
                try {
                  const result = await submitPlanMutation({ quarter_id: quarterId }).unwrap()
                  notify(
                    lab(
                      `Submitted ${result.results.length} office plan(s) for review.`,
                      `${result.results.length} የጽ/ቤት ዕቅዶች ለግምገማ ተልከዋል።`,
                    ),
                  )
                } catch (cause) {
                  notify(errorMessage(cause))
                }
              }}
              disabled={saving || isPlanSaving || isPlanSubmitting || !planQuarterId}
            >
              <Send size={15} /> {isPlanSubmitting ? lab('Submitting…', 'በማስረከብ ላይ…') : lab('Submit 90-Day Plan', 'የ90 ቀናት እቅድ አስረክብ')}
            </button>
          )}
          {isPlanMode && pendingPlanCount > 0 && (
            <span className="hx-pill is-pending">
              {lab(`${pendingPlanCount} plan(s) awaiting review`, `${pendingPlanCount} ዕቅዶች ግምገማ ይጠብቃሉ`)}
            </span>
          )}
          {isPlanMode && approvedPlanCount > 0 && (
            <span className="hx-pill is-approved">
              <Check size={13} /> {lab(`${approvedPlanCount} plan(s) approved`, `${approvedPlanCount} ዕቅዶች ጸድቀዋል`)}
            </span>
          )}
          {isPlanMode && canManagePlan && (approvedPlanCount > 0 || pendingPlanCount > 0) && (
            <button
              type="button"
              className="hx-btn hx-btn-ghost"
              disabled={isPlanAmending || !planQuarterId}
              onClick={async () => {
                if (!planQuarterId) return
                const reason = window.prompt(
                  lab('Reason for amending the 90-day plan (optional):', 'የ90 ቀናት እቅዱን ለማሻሻል ምክንያት (አማራጭ)፡'),
                )
                if (reason === null) return
                try {
                  const res = await amendPlanMutation({
                    quarter_id: planQuarterId,
                    reason: reason.trim() || undefined,
                  }).unwrap()
                  setManage(true)
                  notify(
                    lab(
                      `Reopened ${res.reopened_count} office plan(s) for amendment.`,
                      `${res.reopened_count} የጽ/ቤት ዕቅዶች ለማሻሻያ ተከፍተዋል።`,
                    ),
                  )
                } catch (cause) {
                  notify(errorMessage(cause))
                }
              }}
              title={lab('Reopen submitted or approved plans for amendment', 'የጸደቀውን ወይም የተላከውን እቅድ ለማሻሻያ ክፈት')}
            >
              <Pencil size={14} /> {isPlanAmending ? lab('Amending…', 'በማሻሻል ላይ…') : lab('Amend Plan', 'እቅድ አሻሽል')}
            </button>
          )}
          {totalDirtyCount > 0 ? (
            <>
              <button
                className="hx-btn hx-btn-ghost"
                onClick={() => {
                  discard()
                  setWoredaDrafts({})
                }}
              >
                <RotateCcw size={15} /> {lab('Discard', 'ሰርዝ')}
              </button>
              <button
                className="hx-btn hx-btn-primary"
                onClick={async () => {
                  if (woredaDirtyCount > 0) await handleSaveWoredaRow()
                  if (dirtyCount > 0) {
                    if (isPlanMode) await savePlanGrid()
                    else await save()
                  }
                }}
                disabled={saving || isPlanSaving || isWoredaSaving}
              >
                <Save size={15} />
                {saving || isPlanSaving || isWoredaSaving
                  ? lab('Saving…', 'በማስቀመጥ…')
                  : `${lab('Save', 'አስቀምጥ')} ${totalDirtyCount}`}
              </button>
            </>
          ) : (
            <span className="hx-pill is-approved">
              <Check size={13} /> {lab('Everything saved', 'ሁሉም ተቀምጧል')}
            </span>
          )}
        </div>
      </div>

      <ExecutionToolbar
        locale={locale}
        bootstrap={toolbarBootstrap}
        currentWeek={currentWeek}
        focusWeek={focusWeek}
        setFocusWeek={setFocusWeek}
        filters={filters}
        setFilters={setFilters}
        viewScope={viewScope}
        setViewScope={setViewScope}
        manage={effectiveManage}
        setManage={setManage}
        manageable={isPlanMode && manageable}
        canManageStructure={isPlanMode && canManageStructure}
        onOpenAddCluster={() => setShowAddClusterModal(true)}
        onOpenAddMetric={() => setShowAddMetricModal(true)}
        onResetAddForms={resetAddForms}
        visibleWeeks={visibleWeeks}
      />

      <WeekLockBanner
        locale={locale}
        focusWeek={focusWeek}
        focusInfo={focusInfo}
        focusState={focusState}
        focusLocked={focusLocked}
        openWeek={openWeek}
        nextOpen={nextOpen}
        openOfficeDrafts={openOfficeDrafts}
        canEditPast={canEditPast}
        onJumpToOpenWeek={(seq) => setFocusWeek(seq)}
      />

      {/* ---- The plan grid ---------------------------------------------- */}
      <div className="hx-panel">
        {isPlanMode && (bootstrap?.clusters?.length ?? 0) === 0 && (
          <div
            style={{
              padding: '28px 24px',
              margin: '16px',
              borderRadius: '10px',
              border: '1px dashed var(--hx-line-strong, #94a3b8)',
              background: 'var(--hx-surface-sunken, #f8fafc)',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              alignItems: 'flex-start',
            }}
          >
            <span className="hx-pill is-info" style={{ fontSize: '11px', fontWeight: 700 }}>
              {lab('Step 1 of 3 · New Sub-City Setup', 'ደረጃ 1 ከ3 · የአዲስ ክፍለ ከተማ ማዋቀር')}
            </span>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>
              {lab('Create your first Cluster to start from scratch', 'ከመጀመሪያው ለመጀመር መጀመሪያ ክላስተር ይፍጠሩ')}
            </h3>
            <p style={{ margin: 0, fontSize: '13px', color: 'var(--hx-muted)', maxWidth: '640px' }}>
              {lab(
                'This sub-city does not have any clusters or offices yet. Create your first cluster, then add an office inside it before building your 90-day plan.',
                'ይህ ክፍለ ከተማ እስካሁን ክላስተር ወይም ጽ/ቤት የለውም። የ90 ቀናት ዕቅድ ከመገንባትዎ በፊት መጀመሪያ ክላስተር ይፍጠሩና በውስጡ ጽ/ቤት ያስገቡ።',
              )}
            </p>
            {canManageStructure && (
              <button
                type="button"
                className="hx-btn hx-btn-primary"
                onClick={() => setShowAddClusterModal(true)}
              >
                <Plus size={15} /> {lab('Create First Cluster', 'የመጀመሪያ ክላስተር ፍጠር')}
              </button>
            )}
          </div>
        )}

        {isPlanMode &&
          (bootstrap?.clusters?.length ?? 0) > 0 &&
          (bootstrap?.offices?.length ?? 0) === 0 && (
            <div
              style={{
                padding: '24px',
                margin: '16px',
                borderRadius: '10px',
                border: '1px dashed var(--hx-line-strong, #94a3b8)',
                background: 'var(--hx-surface-sunken, #f8fafc)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <div>
                <span className="hx-pill is-info" style={{ fontSize: '11px', fontWeight: 700 }}>
                  {lab('Step 2 of 3 · Create First Office', 'ደረጃ 2 ከ3 · የመጀመሪያ ጽ/ቤት ፍጠር')}
                </span>
                <h3 style={{ margin: '8px 0 4px', fontSize: '16px', fontWeight: 700 }}>
                  {lab('Add your first Office under a Cluster', 'በክላስተር ስር የመጀመሪያውን ጽ/ቤት ይፍጠሩ')}
                </h3>
                <p style={{ margin: 0, fontSize: '13px', color: 'var(--hx-muted)' }}>
                  {lab(
                    'Your cluster is ready. Next, create at least one office so you can add goals, actions, and weekly plans.',
                    'ክላስተሩ ተፈጥሯል። ቀጥሎ ግቦችን፣ ተግባራትን እና ሳምንታዊ ዕቅዶችን ለመመዝገብ ቢያንስ አንድ ጽ/ቤት ይፍጠሩ።',
                  )}
                </p>
              </div>
              {canManageStructure && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault()
                    const targetClusterId = firstOfficeClusterId || bootstrap?.clusters[0]?.id
                    if (!targetClusterId || !firstOfficeName.trim()) return
                    setFirstOfficeBusy(true)
                    const ok = await saveOffice({
                      cluster_id: targetClusterId,
                      name: firstOfficeName.trim(),
                      name_am: firstOfficeNameAm.trim() || undefined,
                      code: firstOfficeCode.trim() || undefined,
                    })
                    setFirstOfficeBusy(false)
                    if (ok) {
                      setFirstOfficeName('')
                      setFirstOfficeNameAm('')
                      setFirstOfficeCode('')
                      setManage(true)
                    }
                  }}
                  style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'flex-end' }}
                >
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', minWidth: '180px' }}>
                    <span>{lab('Cluster', 'ክላስተር')}</span>
                    <select
                      className="hx-builder-input is-select"
                      value={firstOfficeClusterId || bootstrap?.clusters[0]?.id || ''}
                      onChange={(e) => setFirstOfficeClusterId(Number(e.target.value))}
                    >
                      {(bootstrap?.clusters ?? []).map((c) => (
                        <option key={c.id} value={c.id}>
                          {locale === 'am' && c.name_am ? c.name_am : c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', minWidth: '200px' }}>
                    <span>{lab('Office name *', 'የጽ/ቤት ስም *')}</span>
                    <input
                      className="hx-builder-input"
                      required
                      placeholder={lab('e.g. Education Office', 'ለምሳሌ ትምህርት ጽ/ቤት')}
                      value={firstOfficeName}
                      onChange={(e) => setFirstOfficeName(e.target.value)}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', minWidth: '180px' }}>
                    <span>{lab('Amharic name', 'የአማርኛ ስም')}</span>
                    <input
                      className="hx-builder-input"
                      placeholder="አማርኛ"
                      value={firstOfficeNameAm}
                      onChange={(e) => setFirstOfficeNameAm(e.target.value)}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', width: '110px' }}>
                    <span>{lab('Code', 'ኮድ')}</span>
                    <input
                      className="hx-builder-input"
                      placeholder={lab('auto', 'በራስሰር')}
                      value={firstOfficeCode}
                      onChange={(e) => setFirstOfficeCode(e.target.value.toUpperCase())}
                    />
                  </label>
                  <button type="submit" className="hx-btn hx-btn-primary" disabled={firstOfficeBusy}>
                    <Plus size={14} />{' '}
                    {firstOfficeBusy ? lab('Creating…', 'በመፍጠር ላይ…') : lab('Create First Office', 'የመጀመሪያ ጽ/ቤት ፍጠር')}
                  </button>
                </form>
              )}
            </div>
          )}

        {isPlanMode && effectiveManage && canManagePlan && (bootstrap?.clusters?.length ?? 0) > 0 && (bootstrap?.offices?.length ?? 0) > 0 && (
          <UnifiedAddRow
            locale={locale}
            clusters={bootstrap?.clusters ?? []}
            offices={bootstrap?.offices ?? []}
            woredas={bootstrap?.woredas ?? []}
            goals={goals}
            quarterId={planQuarterId}
            units={(bootstrap?.units ?? []).map((u) => ({
              code: u.code,
              label: u.label,
              symbol: u.symbol,
            }))}
            onSaveRows={async (drafts) => {
              let allOk = true
              for (const draft of drafts) {
                const ok = await addAction(draft, (newId) => {
                  if (draft.execution_level === 'WOREDA') {
                    setExpandedWoredaRows((prev) => ({ ...prev, [newId]: true }))
                  }
                })
                if (!ok) allOk = false
              }
              setPreviewDrafts([])
              if (allOk) {
                notify(lab(`Saved ${drafts.length} plan row(s).`, `${drafts.length} የዕቅድ ረድፎች ተመዝግበዋል።`))
              }
              return allOk
            }}
            onCreateOffice={createOfficeWithId}
            onCancel={() => {
              setPreviewDrafts([])
              setManage(false)
            }}
            onPreviewChange={(drafts) => {
              setPreviewDrafts(drafts)
            }}
          />
        )}
        <div className="hx-grid-scroll" ref={tableRef}>
          <table
            className={`hx-plan-grid ${showClusterColumn ? '' : 'is-no-cluster'} ${effectiveManage ? 'is-manage-active' : ''}`}
          >
            <ExecutionTableHead
              locale={locale}
              showClusterColumn={showClusterColumn}
              showForecast={SHOW_FORECAST}
              visibleWeeks={visibleWeeks}
              focusWeek={focusWeek}
              onSelectFocusWeek={(seq) => setFocusWeek(seq)}
              isPlanMode={isPlanMode}
              manage={effectiveManage}
            />
            <tbody>
              {clusters.slice(clusterOffset, clusterOffset + EXEC_PAGE_SIZE).map((cluster) => {
                const clusterHasOffices = cluster.offices.length > 0
                let clusterSpan = 0
                if (!clusterHasOffices) {
                  clusterSpan = 1
                } else {
                  clusterSpan = cluster.offices.reduce((sum, office) => {
                    if (office.collapsed) return sum + 1
                    const officeMatchingPreviews = isPlanMode
                      ? previewDrafts.filter(
                          (p) =>
                            p.officeId === office.id ||
                            (p.officeId === 'NEW' && office.office.toLowerCase() === p.officeName.toLowerCase()),
                        )
                      : []
                    const previewCount = officeMatchingPreviews.length

                    if (office.goals.length === 0) {
                      return (
                        sum +
                        Math.max(1, previewCount) +
                        (effectiveManage && addGoalFor === office.id ? 1 : 0) +
                        (effectiveManage && addJobFor?.officeId === office.id ? 1 : 0)
                      )
                    }
                    const goalsRows = office.goals.reduce((gSum, g) => {
                      const gPreviews = officeMatchingPreviews.filter(
                        (p) => p.goal.trim().toLowerCase() === (g.goal || '').trim().toLowerCase(),
                      )
                      const extraWoredaRows = g.rows.reduce(
                        (wSum, r) => wSum + (expandedWoredaRows[r.id] ? rowWoredasForAction(r).length : 0),
                        0,
                      )
                      return gSum + Math.max(1, g.rows.length + gPreviews.length + extraWoredaRows)
                    }, 0)
                    const newGoalPreviews = officeMatchingPreviews.filter(
                      (p) =>
                        !office.goals.some(
                          (g) => (g.goal || '').trim().toLowerCase() === p.goal.trim().toLowerCase(),
                        ),
                    )
                    return (
                      sum +
                      goalsRows +
                      newGoalPreviews.length +
                      (effectiveManage && addGoalFor === office.id ? 1 : 0) +
                      (effectiveManage && addJobFor?.officeId === office.id ? 1 : 0)
                    )
                  }, 0)
                }

                return (
                  <Fragment key={`cluster-${cluster.id}`}>
                    {!clusterHasOffices ? (
                      <>
                        <tr key={`cluster-empty-${cluster.id}`} className="hx-plan-row is-empty-cluster">
                          {showClusterColumn ? (
                            <td className="hx-plan-cluster is-sticky-cluster">
                              <div className="hx-cluster-cell">
                                <i className={`hx-cluster-swatch color-${cluster.color}`} />
                                {effectiveManage && canManageStructure ? (
                                  <EditableText
                                    value={cluster.name}
                                    ariaLabel={`Rename ${cluster.name}`}
                                    className="is-cluster"
                                    onCommit={(next) => renameCluster(cluster.id, next)}
                                  />
                                ) : (
                                  <strong>
                                    {localizedText(cluster.translations, 'name', locale, cluster.name, cluster.nameAm)}
                                  </strong>
                                )}
                                {effectiveManage && canManageStructure && (
                                  <div className="hx-cell-actions">
                                    <button
                                      type="button"
                                      className="hx-cell-btn"
                                      onClick={() =>
                                        setAddOfficeFor((curr) => (curr === cluster.id ? null : cluster.id))
                                      }
                                      title={lab('Add office to this cluster', 'ጽ/ቤት ወደዚህ ክላስተር ጨምር')}
                                    >
                                      <Plus size={11} /> {lab('Office', 'ጽ/ቤት')}
                                    </button>
                                    <button
                                      type="button"
                                      className="hx-cell-btn is-danger"
                                      onClick={() => deleteCluster(cluster)}
                                      title={lab('Delete cluster', 'ክላስተር አጥፋ')}
                                    >
                                      <Trash2 size={11} />
                                    </button>
                                  </div>
                                )}
                              </div>
                            </td>
                          ) : null}
                          <td colSpan={columnCount - (showClusterColumn ? 1 : 0)} className="hx-empty-cluster-cell">
                            <span className="hx-muted">
                              {lab('No offices in this cluster yet.', 'በዚህ ክላስተር ውስጥ እስካሁን ጽ/ቤት የለም።')}
                            </span>
                            {effectiveManage && canManageStructure && addOfficeFor !== cluster.id && (
                              <button
                                type="button"
                                className="hx-add-trigger"
                                style={{ marginLeft: '12px' }}
                                onClick={() => setAddOfficeFor(cluster.id)}
                              >
                                <Plus size={12} /> {lab('Add an office', 'ጽ/ቤት ጨምር')}
                              </button>
                            )}
                          </td>
                        </tr>
                        {effectiveManage && canManageStructure && addOfficeFor === cluster.id && (
                          <AddOfficeRow
                            locale={locale}
                            clusterName={cluster.name}
                            colSpan={columnCount}
                            onSave={(name, nameAm, code) => handleAddOffice(cluster.id, name, nameAm, code)}
                            onCancel={() => setAddOfficeFor(null)}
                          />
                        )}
                      </>
                    ) : (
                      <>
                        {cluster.offices.map((office, officeIndex) => {
                          const clusterCell = officeIndex === 0
                          const submittableWeeks = !isPlanMode && canSubmit
                            ? focusedMonthWeeks
                                .map((w) => {
                                  const wCanSubmit =
                                    !w.is_locked &&
                                    (w.state === 'open' || (canEditPast && w.state !== 'upcoming'))
                                  if (!wCanSubmit) return null
                                  const drafts = office.rows.reduce((sum, row) => {
                                    const cell = row.weeks.find((item) => item.sequence === w.sequence)
                                    const key = `${row.id}:${w.sequence}`
                                    const hasPending = Boolean(pending[key])
                                    return (
                                      sum +
                                      ((cell && ['DRAFT', 'REJECTED'].includes(cell.status)) || hasPending ? 1 : 0)
                                    )
                                  }, 0)
                                  return drafts > 0 ? { sequence: w.sequence, drafts } : null
                                })
                                .filter((item): item is { sequence: number; drafts: number } => item !== null)
                            : []

                          const officeMatchingPreviews = isPlanMode
                            ? previewDrafts.filter(
                                (p) =>
                                  p.officeId === office.id ||
                                  (p.officeId === 'NEW' && office.office.toLowerCase() === p.officeName.toLowerCase()),
                              )
                            : []
                          const officeNewGoalPreviews = officeMatchingPreviews.filter(
                            (p) =>
                              !office.goals.some(
                                (g) => (g.goal || '').trim().toLowerCase() === p.goal.trim().toLowerCase(),
                              ),
                          )

                          const officeTotalSpan =
                            (office.goals.length === 0
                              ? Math.max(1, officeMatchingPreviews.length)
                              : office.goals.reduce((s, g) => {
                                  const gPreviews = officeMatchingPreviews.filter(
                                    (p) => p.goal.trim().toLowerCase() === (g.goal || '').trim().toLowerCase(),
                                  )
                                  const extraWoredaRows = g.rows.reduce(
                                    (wSum, r) => wSum + (expandedWoredaRows[r.id] ? rowWoredasForAction(r).length : 0),
                                    0,
                                  )
                                  return s + Math.max(1, g.rows.length + gPreviews.length + extraWoredaRows)
                                }, 0)) + officeNewGoalPreviews.length

                          const clusterCellNode = () =>
                            clusterCell && showClusterColumn ? (
                              <td rowSpan={clusterSpan} className="hx-plan-cluster is-sticky-cluster">
                                <div className="hx-cluster-cell">
                                  <i className={`hx-cluster-swatch color-${cluster.color}`} />
                                  {effectiveManage && canManageStructure ? (
                                    <EditableText
                                      value={cluster.name}
                                      ariaLabel={`Rename ${cluster.name}`}
                                      className="is-cluster"
                                      onCommit={(next) => renameCluster(cluster.id, next)}
                                    />
                                  ) : (
                                    <strong>
                                      {localizedText(
                                        cluster.translations,
                                        'name',
                                        locale,
                                        cluster.name,
                                        cluster.nameAm,
                                      )}
                                    </strong>
                                  )}
                                  {effectiveManage && canManageStructure && (
                                    <div className="hx-cell-actions">
                                      <button
                                        type="button"
                                        className="hx-cell-btn"
                                        onClick={() =>
                                          setAddOfficeFor((curr) => (curr === cluster.id ? null : cluster.id))
                                        }
                                        title={lab('Add office to this cluster', 'ጽ/ቤት ወደዚህ ክላስተር ጨምር')}
                                      >
                                        <Plus size={11} /> {lab('Office', 'ጽ/ቤት')}
                                      </button>
                                      <button
                                        type="button"
                                        className="hx-cell-btn is-danger"
                                        onClick={() => deleteCluster(cluster)}
                                        title={lab('Delete cluster', 'ክላስተር አጥፋ')}
                                      >
                                        <Trash2 size={11} />
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </td>
                            ) : null

                          const officeCell = (span: number) => (
                            <td
                              rowSpan={span}
                              className={`hx-plan-office is-sticky-office ${officeIndex === 0 && !showClusterColumn ? 'is-first' : ''}`}
                            >
                              <div className="hx-office-cell">
                                <button
                                  type="button"
                                  className={`hx-office-toggle ${office.collapsed ? 'is-collapsed' : ''}`}
                                  onClick={() =>
                                    setCollapsed((current) => ({ ...current, [office.id]: !current[office.id] }))
                                  }
                                  aria-expanded={!office.collapsed}
                                  title={office.collapsed ? 'Expand' : 'Collapse'}
                                >
                                  <ChevronsUpDown size={13} />
                                </button>
                                <div className="hx-office-copy">
                                  {effectiveManage && canManageStructure ? (
                                    <EditableText
                                      value={office.office}
                                      ariaLabel={`Rename ${office.office}`}
                                      className="is-office"
                                      onCommit={(next) => renameOffice(office.id, next)}
                                    />
                                  ) : (
                                    <strong>
                                      {localizedText(
                                        office.translations,
                                        'name',
                                        locale,
                                        office.office,
                                        office.officeAm,
                                      )}
                                    </strong>
                                  )}
                                  <span>
                                    <i className={`hx-dot color-${office.color}`} />
                                    {office.rows.length} {office.rows.length === 1 ? 'action' : 'actions'}
                                  </span>
                                </div>
                                {effectiveManage && (
                                  <div className="hx-cell-actions">
                                    {canManagePlan && (
                                      <>
                                        <button
                                          type="button"
                                          className="hx-cell-btn"
                                          onClick={() => {
                                            setAddJobFor(null)
                                            setAddGoalFor((curr) => (curr === office.id ? null : office.id))
                                          }}
                                          title={lab('Add goal', 'ግብ ጨምር')}
                                        >
                                          <Plus size={11} /> {lab('Goal', 'ግብ')}
                                        </button>
                                        <button
                                          type="button"
                                          className="hx-cell-btn"
                                          onClick={() => {
                                            setAddGoalFor(null)
                                            setAddJobFor((curr) =>
                                              curr?.officeId === office.id ? null : { officeId: office.id },
                                            )
                                          }}
                                          title={lab('Add job', 'ስራ ጨምር')}
                                        >
                                          <Plus size={11} /> {lab('Job', 'ስራ')}
                                        </button>
                                      </>
                                    )}
                                    {canManageStructure && (
                                      <button
                                        type="button"
                                        className="hx-cell-btn is-danger"
                                        onClick={() => deleteOffice(office)}
                                        title={lab('Delete this office', 'ይህን ጽ/ቤት አጥፋ')}
                                        aria-label={lab(`Delete ${office.office}`, `${office.office} አጥፋ`)}
                                      >
                                        <Trash2 size={11} />
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                              {submittableWeeks.map((sw) => (
                                <button
                                  key={sw.sequence}
                                  className="hx-submit"
                                  onClick={() => submitWeek(office.id, sw.sequence)}
                                >
                                  <Send size={12} /> {weekMark(locale, sw.sequence)} · {sw.drafts}
                                </button>
                              ))}
                            </td>
                          )

                          // Empty office (no goals and no actions created yet)
                          if (office.goals.length === 0) {
                            if (officeMatchingPreviews.length > 0) {
                              return (
                                <Fragment key={`office-empty-${office.id}`}>
                                  {officeMatchingPreviews.map((pDraft, pIdx) => {
                                    const isFirst = pIdx === 0
                                    const goalCellNode =
                                      pIdx === 0 ? (
                                        <td rowSpan={officeMatchingPreviews.length} className="hx-plan-goal is-preview-cell">
                                          <div className="hx-plan-goal-wrap">
                                            <div>
                                              <strong>{pDraft.goal}</strong>
                                            </div>
                                            <span className="hx-preview-pill">{lab('New Goal', 'አዲስ ግብ')}</span>
                                          </div>
                                        </td>
                                      ) : null
                                    return renderPreviewRow({
                                      draft: pDraft,
                                      isFirstRowOfOffice: isFirst,
                                      clusterCellNode: isFirst ? clusterCellNode() : null,
                                      officeCellNode: isFirst ? officeCell(officeTotalSpan) : null,
                                      goalCellNode,
                                    })
                                  })}
                                </Fragment>
                              )
                            }
                            return (
                              <Fragment key={`office-empty-${office.id}`}>
                                <tr className="hx-plan-row is-empty-office">
                                  {clusterCellNode()}
                                  {officeCell(1)}
                                  <td className="hx-plan-goal">—</td>
                                  <td className="hx-plan-vision">—</td>
                                  <td className="hx-plan-action">
                                    <div className="hx-plan-title">
                                      <span className="hx-muted">
                                        {lab('No actions planned yet.', 'ምንም ተግባር አልተያዘም።')}
                                      </span>
                                    </div>
                                    {effectiveManage && canManagePlan && !addGoalFor && !addJobFor && (
                                      <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
                                        <button
                                          type="button"
                                          className="hx-add-trigger"
                                          onClick={() => {
                                            setAddJobFor(null)
                                            setAddGoalFor(office.id)
                                          }}
                                        >
                                          <Plus size={12} /> {lab('Add goal', 'ግብ ጨምር')}
                                        </button>
                                        <button
                                          type="button"
                                          className="hx-add-trigger"
                                          onClick={() => {
                                            setAddGoalFor(null)
                                            setAddJobFor({ officeId: office.id })
                                          }}
                                        >
                                          <Plus size={12} /> {lab('Add job', 'ስራ ጨምር')}
                                        </button>
                                      </div>
                                    )}
                                  </td>
                                  <td className="hx-plan-unit">—</td>
                                  <td className="hx-plan-num">0</td>
                                  {!isPlanMode && <td className="hx-plan-comparison">—</td>}
                                  {visibleWeeks.map((week) => (
                                    <td key={week.sequence} className="hx-plan-cell is-locked">
                                      <span className="hx-plan-empty">·</span>
                                    </td>
                                  ))}
                                  {!isPlanMode && <td className="hx-plan-num hx-plan-wow">—</td>}
                                  {SHOW_FORECAST && (
                                    <td className="hx-plan-pace-col">
                                      <span className="hx-muted">—</span>
                                    </td>
                                  )}
                                  {effectiveManage && <td className="hx-plan-actions-cell">—</td>}
                                </tr>
                                {effectiveManage && canManagePlan && addGoalFor === office.id && (
                                  <AddGoalRow
                                    locale={locale}
                                    officeName={office.office}
                                    colSpan={columnCount - (showClusterColumn ? 1 : 0)}
                                    onSave={(title, titleAm, code) => handleAddGoal(office.id, title, titleAm, code)}
                                    onCancel={() => setAddGoalFor(null)}
                                  />
                                )}
                                {effectiveManage && canManagePlan && addJobFor?.officeId === office.id && (
                                  <AddJobForm
                                    locale={locale}
                                    officeId={office.id}
                                    officeName={office.office}
                                    defaultGoal={addJobFor.defaultGoal}
                                    goals={[]}
                                    units={(bootstrap?.units ?? []).map((unit) => ({
                                      code: unit.code,
                                      label: unit.label,
                                      symbol: unit.symbol,
                                    }))}
                                    woredas={(bootstrap?.woredas ?? []).filter((w) => w.office_id === office.id)}
                                    colSpan={columnCount - (showClusterColumn ? 1 : 0)}
                                    onSave={saveJob}
                                    onCancel={() => setAddJobFor(null)}
                                  />
                                )}
                              </Fragment>
                            )
                          }

                          // Collapsed office: one aggregate row, still expandable.
                          if (office.collapsed) {
                            const values = weeks.map((week) =>
                              office.rows.reduce(
                                (sum, row) => {
                                  const pendingValue = pending[`${row.id}:${week.sequence}`]?.value
                                  const actual = row.weeks.find((cell) => cell.sequence === week.sequence)?.actual ?? 0
                                  return sum + (pendingValue !== undefined ? Number(pendingValue) : actual)
                                },
                                0,
                              ),
                            )
                            const target = office.rows.reduce((sum, row) => sum + row.target, 0)
                            const paceWeek = Math.min(focusWeek, currentWeek)
                            const pace = paceOf(values, paceWeek, weeks.length, target)
                            const wow = focusWeek <= currentWeek ? wowAt(values, focusWeek) : null
                            const monthWeeks = focusedMonthWeeks
                            const monthPlan = office.rows.reduce(
                              (sum, row) =>
                                sum +
                                monthWeeks.reduce(
                                  (planned, week) => {
                                    const rowWeek = row.weeks.find((cell) => cell.sequence === week.sequence)
                                    return (
                                      planned +
                                      Number(pending[`${row.id}:${week.sequence}`]?.planned ?? rowWeek?.planned ?? 0)
                                    )
                                  },
                                  0,
                                ),
                              0,
                            )
                            const monthReport = monthWeeks.reduce(
                              (sum, week) => sum + (values[week.sequence - 1] ?? 0),
                              0,
                            )
                            return (
                              <tr key={`office-${office.id}`} className="hx-plan-row is-collapsed">
                                {clusterCellNode()}
                                {officeCell(1)}
                                <td className="hx-plan-goal">—</td>
                                <td className="hx-plan-vision">—</td>
                                <td className="hx-plan-action">
                                  <button
                                    type="button"
                                    className="hx-collapsed-hint"
                                    onClick={() => setCollapsed((current) => ({ ...current, [office.id]: false }))}
                                  >
                                    {office.rows.length} {office.rows.length === 1 ? 'action' : 'actions'} hidden ·
                                    expand
                                  </button>
                                </td>
                                <td className="hx-plan-unit">{formatMetricUnit(office.rows[0]?.unit, locale)}</td>
                                <td className="hx-plan-num hx-plan-wow">
                                  {fmt(target)}
                                </td>
                                {!isPlanMode && (
                                  <td className="hx-plan-comparison">
                                    <div className="hx-comparison-badges">
                                      <span className="hx-comp-pill is-info" title={lab('Monthly plan', 'ወርሃዊ ዕቅድ')}>
                                        P: {fmt(monthPlan)}
                                      </span>
                                      <span className="hx-comp-pill is-info" title={lab('Monthly report', 'ወርሃዊ ሪፖርት')}>
                                        R: {fmt(monthReport)}
                                      </span>
                                    </div>
                                  </td>
                                )}
                                {values.slice(0, visibleWeeks.length).map((value, index) => (
                                  <td
                                    key={index}
                                    className={`hx-plan-cell is-aggregate ${visibleWeeks[index]?.state !== 'open' && !isPlanMode ? 'is-locked' : ''}`}
                                  >
                                    {value ? fmt(value) : <span className="hx-plan-empty">·</span>}
                                  </td>
                                ))}
                                {!isPlanMode && (
                                  <td className="hx-plan-num">
                                    {wow === null ? <span className="hx-wow is-flat">—</span> : wowCell(wow)}
                                  </td>
                                )}
                                {SHOW_FORECAST && (
                                  <td className="hx-plan-pace-col">
                                    <strong>{fmt(pace.projected)}</strong>
                                    <small>{Math.round(pace.percent)}% of target</small>
                                  </td>
                                )}
                                {manage && <td className="hx-plan-actions-cell">—</td>}
                              </tr>
                            )
                          }

                          return (
                            <Fragment key={`office-block-${office.id}`}>
                              {office.goals.map((goal, goalIndex) => {
                                const matchingPreviews = isPlanMode
                                  ? officeMatchingPreviews.filter(
                                      (p) =>
                                        p.goal.trim().toLowerCase() === (goal.goal || '').trim().toLowerCase(),
                                    )
                                  : []
                                const extraGoalWoredas = goal.rows.reduce(
                                  (wSum, r) => wSum + (expandedWoredaRows[r.id] ? rowWoredasForAction(r).length : 0),
                                  0,
                                )
                                const goalSpan = Math.max(1, goal.rows.length + matchingPreviews.length + extraGoalWoredas)

                                if (goal.rows.length === 0) {
                                  const firstOfOffice = goalIndex === 0
                                  if (matchingPreviews.length > 0) {
                                    return (
                                      <Fragment key={`goal-preview-group-${goal.id}`}>
                                        {matchingPreviews.map((pDraft, pIdx) => {
                                          const isFirst = firstOfOffice && pIdx === 0
                                          const goalCellNode =
                                            pIdx === 0 ? (
                                              <td rowSpan={goalSpan} className="hx-plan-goal">
                                                <span>
                                                  {localizedText(
                                                    goal.translations,
                                                    'title',
                                                    locale,
                                                    goal.goal,
                                                    goal.goalAm,
                                                  )}
                                                </span>
                                              </td>
                                            ) : null
                                          return renderPreviewRow({
                                            draft: pDraft,
                                            isFirstRowOfOffice: isFirst,
                                            clusterCellNode: isFirst ? clusterCellNode() : null,
                                            officeCellNode: isFirst ? officeCell(officeTotalSpan) : null,
                                            goalCellNode,
                                          })
                                        })}
                                      </Fragment>
                                    )
                                  }

                                  return (
                                    <tr key={`goal-empty-${goal.id}`} className="hx-plan-row">
                                      {firstOfOffice ? clusterCellNode() : null}
                                      {firstOfOffice ? officeCell(officeTotalSpan) : null}
                                      <td rowSpan={1} className="hx-plan-goal">
                                        {effectiveManage && canManagePlan ? (
                                          <div className="hx-plan-goal-wrap">
                                            <div>
                                              <EditableText
                                                value={goal.goal}
                                                ariaLabel={`Rename ${goal.goal}`}
                                                onCommit={(next) =>
                                                  void renameGoal(goal.id, { goal: next, title: next })
                                                }
                                              />
                                              {goal.goalAm ? (
                                                <small
                                                  className="hx-muted"
                                                  style={{ display: 'block', fontSize: '0.72rem' }}
                                                >
                                                  {goal.goalAm}
                                                </small>
                                              ) : null}
                                            </div>
                                            <div className="hx-goal-actions">
                                              <button
                                                type="button"
                                                className="hx-goal-btn"
                                                title={lab('Add job to this goal', 'ለዚህ ግብ ስራ ጨምር')}
                                                onClick={() => {
                                                  setAddGoalFor(null)
                                                  setAddJobFor({ officeId: office.id, defaultGoal: goal.goal })
                                                }}
                                              >
                                                <Plus size={11} />
                                              </button>
                                              <button
                                                type="button"
                                                className="hx-goal-btn"
                                                title={lab('Edit goal details', 'የግብ ዝርዝር አርትዕ')}
                                                onClick={() =>
                                                  setEditingGoal({
                                                    id: goal.id,
                                                    title: goal.goal,
                                                    title_am: goal.goalAm,
                                                    code: goal.code,
                                                    action_count: 0,
                                                  })
                                                }
                                              >
                                                <Pencil size={11} />
                                              </button>
                                            </div>
                                          </div>
                                        ) : (
                                          <span>
                                            {localizedText(goal.translations, 'title', locale, goal.goal, goal.goalAm)}
                                          </span>
                                        )}
                                      </td>
                                      <td className="hx-plan-vision">—</td>
                                      <td className="hx-plan-action">
                                        <div className="hx-plan-title">
                                          <span className="hx-muted" style={{ fontStyle: 'italic', fontSize: '11px' }}>
                                            {lab('No actions under this goal yet.', 'በዚህ ግብ ስር ምንም ተግባር የለም።')}
                                          </span>
                                        </div>
                                        {effectiveManage && canManagePlan && (
                                          <button
                                            type="button"
                                            className="hx-add-trigger"
                                            onClick={() => {
                                              setAddGoalFor(null)
                                              setAddJobFor({ officeId: office.id, defaultGoal: goal.goal })
                                            }}
                                            style={{ marginTop: '3px' }}
                                          >
                                            <Plus size={12} /> {lab('Add job to this goal', 'ለዚህ ግብ ስራ ጨምር')}
                                          </button>
                                        )}
                                      </td>
                                      <td className="hx-plan-unit">—</td>
                                      <td className="hx-plan-num">0</td>
                                      {!isPlanMode && <td className="hx-plan-comparison">—</td>}
                                      {visibleWeeks.map((week) => (
                                        <td key={week.sequence} className="hx-plan-cell is-locked">
                                          <span className="hx-plan-empty">·</span>
                                        </td>
                                      ))}
                                      {!isPlanMode && <td className="hx-plan-num hx-plan-wow">—</td>}
                                      {SHOW_FORECAST && (
                                        <td className="hx-plan-pace-col">
                                          <span className="hx-muted">—</span>
                                        </td>
                                      )}
                                      {effectiveManage && <td className="hx-plan-actions-cell">—</td>}
                                    </tr>
                                  )
                                }

                                return (
                                  <Fragment key={`goal-group-${goal.id}`}>
                                    {goal.rows.map((row, rowIndex) => {
                                      const firstOfOffice = goalIndex === 0 && rowIndex === 0
                                      const values = row.weeks.map((week) => {
                                        const pendingValue = pending[`${row.id}:${week.sequence}`]?.value
                                        return pendingValue !== undefined ? Number(pendingValue) : week.actual
                                      })
                                      const wow = focusWeek <= currentWeek ? wowAt(values, focusWeek) : null
                                      const paceWeek = Math.min(focusWeek, currentWeek)
                                      const pace = paceOf(values, paceWeek, weeks.length, row.target)

                                      const monthWeeks = row.weeks.filter((week) =>
                                        focusedMonthSequences.has(week.sequence),
                                      )
                                      const monthActual = monthWeeks.reduce(
                                        (sum, week) => sum + (values[week.sequence - 1] ?? 0),
                                        0,
                                      )
                                      const monthPlan = monthWeeks.reduce((s, w) => {
                                        const pPlan = pending[`${row.id}:${w.sequence}`]?.planned
                                        return s + (pPlan !== undefined ? Number(pPlan) : (w.planned || 0))
                                      }, 0)

                                      const noteCell = row.weeks.find((cell) => cell.sequence === focusWeek)
                                      const noteKey = `${row.id}:${focusWeek}`
                                      const noteLocked =
                                        !editable ||
                                        noteCell?.state !== 'open' ||
                                        noteCell?.status === 'SUBMITTED' ||
                                        noteCell?.status === 'APPROVED'

                                      const hasOfficeWoredas = rowWoredasForAction(row).length > 0
                                      const hasLiveWoredaDrafts = Object.keys(woredaDrafts).some(
                                        (k) => Number(k.split(':')[0]) === row.id,
                                      )
                                      const hasWoredaPlan = woredaRowTotalPlan(row) > 0
                                      const useWoredaPlanSum =
                                        (isPlanMode && hasLiveWoredaDrafts) || hasWoredaPlan
                                      const useWoredaActualSum =
                                        !isPlanMode && hasOfficeWoredas && (hasLiveWoredaDrafts || row.has_woreda_breakdown)
                                      const rowWoredas = expandedWoredaRows[row.id] ? rowWoredasForAction(row) : []
                                      const liveParentTarget =
                                        isPlanMode && useWoredaPlanSum ? woredaRowTotalPlan(row) : row.target
                                      const liveMonthActual = useWoredaActualSum
                                        ? monthWeeks.reduce((s, w) => s + woredaRowSumForWeek(row, w.week_id, w.sequence, 'actual'), 0)
                                        : monthActual
                                      const liveMonthPlan = useWoredaPlanSum
                                        ? monthWeeks.reduce((s, w) => s + woredaRowSumForWeek(row, w.week_id, w.sequence, 'plan'), 0)
                                        : monthPlan

                                      return (
                                        <Fragment key={row.id}>
                                          <tr className="hx-plan-row" data-row={row.id}>
                                          {firstOfOffice ? clusterCellNode() : null}
                                          {rowIndex === 0 && goalIndex === 0 ? officeCell(officeTotalSpan) : null}
                                          {rowIndex === 0 ? (
                                            <td rowSpan={goalSpan} className="hx-plan-goal">
                                              {effectiveManage && canManagePlan ? (
                                                <div className="hx-plan-goal-wrap">
                                                  <div>
                                                    <EditableText
                                                      value={goal.goal}
                                                      ariaLabel={`Rename ${goal.goal}`}
                                                      onCommit={(next) =>
                                                        void renameGoal(goal.id, { goal: next, title: next })
                                                      }
                                                    />
                                                    {goal.goalAm ? (
                                                      <small
                                                        className="hx-muted"
                                                        style={{ display: 'block', fontSize: '0.72rem' }}
                                                      >
                                                        {goal.goalAm}
                                                      </small>
                                                    ) : null}
                                                  </div>
                                                  <div className="hx-goal-actions">
                                                    <button
                                                      type="button"
                                                      className="hx-goal-btn"
                                                      title={lab('Add job to this goal', 'ለዚህ ግብ ስራ ጨምር')}
                                                      onClick={() => {
                                                        setAddGoalFor(null)
                                                        setAddJobFor({ officeId: office.id, defaultGoal: goal.goal })
                                                      }}
                                                    >
                                                      <Plus size={11} />
                                                    </button>
                                                    <button
                                                      type="button"
                                                      className="hx-goal-btn"
                                                      title={lab('Edit goal details', 'የግብ ዝርዝር አርትዕ')}
                                                      onClick={() =>
                                                        setEditingGoal({
                                                          id: goal.id,
                                                          title: goal.goal,
                                                          title_am: goal.goalAm,
                                                          code: goal.code,
                                                          action_count: goal.rows.length,
                                                        })
                                                      }
                                                    >
                                                      <Pencil size={11} />
                                                    </button>
                                                  </div>
                                                </div>
                                              ) : (
                                                <span>
                                                  {localizedText(goal.translations, 'title', locale, goal.goal, goal.goalAm)}
                                                </span>
                                              )}
                                            </td>
                                          ) : null}

                                          {/* Vision Column */}
                                          <td className="hx-plan-vision">
                                            {effectiveManage && canManagePlan ? (
                                              <EditableText
                                                value={row.vision || ''}
                                                ariaLabel={`Objective for ${row.action}`}
                                                onCommit={(next) => void editAction(row.id, { vision: next })}
                                              />
                                            ) : (
                                              <span>{row.vision || '—'}</span>
                                            )}
                                          </td>

                                          {/* Action Item Column */}
                                          <td className="hx-plan-action">
                                            <div className="hx-plan-title">
                                              <button
                                                type="button"
                                                className={`hx-status-dot ${row.status === 'ON_TRACK' ? 'is-on' : row.status === 'AT_RISK' ? 'is-risk' : 'is-lag'} ${effectiveManage && canManagePlan ? 'is-clickable' : ''}`}
                                                onClick={() => effectiveManage && canManagePlan && cycleStatus(row)}
                                                disabled={!effectiveManage || !canManagePlan}
                                                title={effectiveManage && canManagePlan ? 'Click to change the status' : row.status}
                                                aria-label={`Status ${row.status}`}
                                              />
                                              <div>
                                                {effectiveManage && canManagePlan ? (
                                                  <EditableText
                                                    value={row.action}
                                                    ariaLabel={`Rename ${row.action}`}
                                                    onCommit={(next) => void editAction(row.id, { action: next })}
                                                  />
                                                ) : (
                                                  <strong>
                                                    {localizedText(
                                                      row.translations?.action,
                                                      'title',
                                                      locale,
                                                      row.action,
                                                      row.action_am,
                                                    )}
                                                  </strong>
                                                )}
                                                <small>
                                                  {row.code}
                                                  {row.execution_level === 'WOREDA' && row.woreda
                                                    ? ` · ${locale === 'am' && row.woreda_am ? row.woreda_am : row.woreda}`
                                                    : ''}
                                                  {row.tags && ` · ${row.tags.split(',').map((tag) => `#${tag.trim()}`).join(' ')}`}
                                                </small>
                                                {(hasOfficeWoredas || (isPlanMode && canManagePlan)) && (
                                                    <div style={{ marginTop: 4, display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                                                      {hasOfficeWoredas && (
                                                        <button
                                                          type="button"
                                                          className={`hx-woreda-expand-btn ${expandedWoredaRows[row.id] ? 'is-expanded' : ''}`}
                                                          aria-expanded={Boolean(expandedWoredaRows[row.id])}
                                                          onClick={() =>
                                                            setExpandedWoredaRows((prev) => ({
                                                              ...prev,
                                                              [row.id]: !prev[row.id],
                                                            }))
                                                          }
                                                          title={
                                                            expandedWoredaRows[row.id]
                                                              ? lab('Hide Woredas', 'ወረዳዎችን ደብቅ')
                                                              : lab('Show Woredas', 'ወረዳዎችን አሳይ')
                                                          }
                                                        >
                                                          <MapPin size={11} />
                                                          {lab(
                                                            `Woredas (${rowWoredasForAction(row).length})`,
                                                            `ወረዳዎች (${rowWoredasForAction(row).length})`,
                                                          )}
                                                          {row.has_woreda_breakdown ? ' ✓' : ''}
                                                        </button>
                                                      )}
                                                      {isPlanMode && canManagePlan && (
                                                        <button
                                                          type="button"
                                                          className="hx-btn hx-btn-ghost hx-btn-tiny"
                                                          onClick={() => {
                                                            const initLevel: 'OFFICE' | 'WOREDA' =
                                                              row.execution_level === 'WOREDA' || row.has_woreda_breakdown
                                                                ? 'WOREDA'
                                                                : 'OFFICE'
                                                            const initIds =
                                                              initLevel === 'WOREDA'
                                                                ? (row.activated_woreda_ids?.length ?? 0) > 0
                                                                  ? row.activated_woreda_ids
                                                                  : woredasForOffice(row.office_id).map((w) => w.id)
                                                                : []
                                                            setAssigningWoredas({
                                                              row,
                                                              level: initLevel,
                                                              selectedIds: initIds,
                                                            })
                                                          }}
                                                          title={lab('Assign or edit Woredas for this action', 'ለዚህ ተግባር ወረዳዎችን መድብ / አስተካክል')}
                                                        >
                                                          <MapPin size={11} />{' '}
                                                          {hasOfficeWoredas
                                                            ? lab('Edit Woredas', 'ወረዳ አስተካክል')
                                                            : lab('Assign Woredas', 'ወረዳዎችን መድብ')}
                                                        </button>
                                                      )}
                                                      {Object.keys(woredaDrafts).some((k) => Number(k.split(':')[0]) === row.id) && (
                                                        <button
                                                          type="button"
                                                          className="hx-btn hx-btn-primary hx-btn-tiny"
                                                          disabled={isWoredaSaving}
                                                          onClick={() => void handleSaveWoredaRow(row.id)}
                                                        >
                                                          <Save size={11} /> {lab('Save Woredas', 'ወረዳዎችን አስቀምጥ')}
                                                        </button>
                                                      )}
                                                    </div>
                                                  )}
                                              </div>
                                            </div>
                                            {!isPlanMode && (
                                              <input
                                                className={`hx-plan-note ${noteCell ? STATUS_CLASS[noteCell.status] : 'is-empty'} ${pending[noteKey] ? 'is-dirty' : ''}`}
                                                value={pending[noteKey] ? pending[noteKey].remark : noteCell?.remark ?? ''}
                                                placeholder={
                                                  noteLocked
                                                    ? `${weekMark(locale, focusWeek)} ${lab('note', 'ማስታወሻ')}`
                                                    : lab('Explain the variance…', 'ልዩነቱን ያብራሩ…')
                                                }
                                                aria-label={`${row.action}, ${lab('Week', 'ሳምንት')} ${focusWeek} ${lab('note', 'ማስታወሻ')}`}
                                                disabled={noteLocked}
                                                onChange={(event) =>
                                                  setCell(row.id, focusWeek, {
                                                    value: pending[noteKey]?.value ?? noteCell?.actual ?? 0,
                                                    remark: event.target.value,
                                                  })
                                                }
                                              />
                                            )}
                                          </td>

                                          {/* Unit Column */}
                                          <td className="hx-plan-unit">
                                            {effectiveManage && canManagePlan ? (
                                              <select
                                                className="hx-manage-select"
                                                value={row.unit_code}
                                                aria-label={`${row.action} metric`}
                                                onChange={(event) =>
                                                  void editAction(row.id, { unit_code: event.target.value })
                                                }
                                              >
                                                {(bootstrap?.units ?? []).map((unit) => (
                                                  <option key={unit.code} value={unit.code}>
                                                    {formatMetricUnit(unit.symbol, locale)}
                                                  </option>
                                                ))}
                                              </select>
                                            ) : (
                                              formatMetricUnit(row.unit, locale)
                                            )}
                                          </td>

                                          {/* Quarter Target Column */}
                                          <td className="hx-plan-num hx-plan-wow">
                                            {effectiveManage && canManagePlan && !hasOfficeWoredas ? (
                                              <EditableNumber
                                                value={row.target}
                                                ariaLabel={`${row.action} target`}
                                                onCommit={(next) => void editAction(row.id, { target: next })}
                                              />
                                            ) : (
                                              <>
                                                {fmt(liveParentTarget)} <small>{formatMetricUnit(row.unit, locale)}</small>
                                              </>
                                            )}
                                          </td>

                                          {/* Monthly plan / report */}
                                          {!isPlanMode && (
                                            <td className="hx-plan-comparison">
                                              <div className="hx-comparison-badges">
                                                <span className="hx-comp-pill is-info" title={lab('Monthly plan', 'ወርሃዊ ዕቅድ')}>
                                                  P: {fmt(liveMonthPlan)}
                                                </span>
                                                <span className="hx-comp-pill is-info" title={lab('Monthly report', 'ወርሃዊ ሪፖርት')}>
                                                  R: {fmt(liveMonthActual)}
                                                </span>
                                              </div>
                                            </td>
                                          )}

                                          {/* Week Cells */}
                                          {visibleWeeks.map((w) => {
                                            const baseCell: WeekCell = row.weeks.find((item) => item.sequence === w.sequence) ?? {
                                              week_id: w.id,
                                              sequence: w.sequence,
                                              actual: 0,
                                              planned: 0,
                                              remark: '',
                                              status: 'EMPTY' as const,
                                              has_record: false,
                                              state: (w.state as 'open' | 'closed' | 'upcoming') || 'closed',
                                              is_closed: w.state === 'closed',
                                              locked: Boolean(w.is_locked),
                                              opens_on: w.starts_on,
                                            }
                                            const cell: WeekCell = {
                                              ...baseCell,
                                              planned: useWoredaPlanSum
                                                ? woredaRowSumForWeek(row, w.id, w.sequence, 'plan')
                                                : baseCell.planned,
                                              actual: useWoredaActualSum
                                                ? woredaRowSumForWeek(row, w.id, w.sequence, 'actual')
                                                : baseCell.actual,
                                            }
                                            return (
                                              <td
                                                key={w.sequence}
                                                className={`hx-plan-cell ${w.sequence === focusWeek ? 'is-focus' : ''} ${w.state !== 'open' && !isPlanMode ? 'is-locked' : ''}`}
                                              >
                                                {cellInput(row, cell, hasOfficeWoredas)}
                                              </td>
                                            )
                                          })}

                                          {/* WoW % Column */}
                                          {!isPlanMode && (
                                            <td className="hx-plan-num">
                                              {wow === null ? <span className="hx-wow is-flat">—</span> : wowCell(wow)}
                                            </td>
                                          )}

                                          {SHOW_FORECAST && (
                                            <td className="hx-plan-pace-col">
                                              <strong>
                                                {fmt(pace.projected)} <em>{formatMetricUnit(row.unit, locale)}</em>
                                              </strong>
                                              <small>{Math.round(pace.percent)}% of target</small>
                                            </td>
                                          )}

                                          {/* Actions Column (Manage Mode) */}
                                          {effectiveManage && (
                                            <td className="hx-plan-actions-cell">
                                              <button
                                                type="button"
                                                className="hx-cell-btn is-danger"
                                                onClick={() => {
                                                  if (window.confirm(lab(`Delete "${row.action}"?`, `"${row.action}" ይሰረዝ?`))) {
                                                    void removeAction(row.id)
                                                  }
                                                }}
                                                title={lab('Delete this action row', 'ይህን ረድፍ አጥፋ')}
                                                aria-label={lab(`Delete ${row.action}`, `${row.action} አጥፋ`)}
                                              >
                                                <Trash2 size={12} />
                                              </button>
                                            </td>
                                          )}
                                        </tr>
                                        {rowWoredas.map((woreda) => {
                                          const wTotalPlan = weeks.reduce(
                                            (s, wk) => s + woredaCellValue(row, woreda.id, wk.id, wk.sequence, 'plan'),
                                            0,
                                          )
                                          const wMonthActual = visibleWeeks.reduce(
                                            (s, wk) => s + woredaCellValue(row, woreda.id, wk.id, wk.sequence, 'actual'),
                                            0,
                                          )
                                          const wMonthPlan = visibleWeeks.reduce(
                                            (s, wk) => s + woredaCellValue(row, woreda.id, wk.id, wk.sequence, 'plan'),
                                            0,
                                          )
                                          return (
                                            <tr key={`woreda-sub-${row.id}-${woreda.id}`} className="hx-woreda-subrow">
                                              <td className="hx-plan-vision" />
                                              <td className="hx-plan-action">
                                                <div className="hx-plan-title">
                                                  <MapPin size={12} className="hx-muted" />
                                                  <strong>
                                                    {locale === 'am' && woreda.name_am ? woreda.name_am : woreda.name}
                                                  </strong>
                                                </div>
                                              </td>
                                              <td className="hx-plan-unit">{formatMetricUnit(row.unit, locale)}</td>
                                              <td className="hx-plan-num hx-plan-wow">
                                                {fmt(isPlanMode ? wTotalPlan : wMonthActual)}{' '}
                                                <small>{formatMetricUnit(row.unit, locale)}</small>
                                              </td>
                                              {!isPlanMode && (
                                                <td className="hx-plan-comparison">
                                                  <div className="hx-comparison-badges">
                                                    <span className="hx-comp-pill is-info" title={lab('Monthly plan', 'ወርሃዊ ዕቅድ')}>
                                                      P: {fmt(wMonthPlan)}
                                                    </span>
                                                    <span className="hx-comp-pill is-info" title={lab('Monthly report', 'ወርሃዊ ሪፖርት')}>
                                                      R: {fmt(wMonthActual)}
                                                    </span>
                                                  </div>
                                                </td>
                                              )}
                                              {visibleWeeks.map((w) => {
                                                const dKey = `${row.id}:${woreda.id}:${w.id}`
                                                const val = woredaCellValue(
                                                  row,
                                                  woreda.id,
                                                  w.id,
                                                  w.sequence,
                                                  isPlanMode ? 'plan' : 'actual',
                                                )
                                                const canInput = isPlanMode
                                                  ? canManagePlan
                                                  : editable && !w.is_locked && w.state !== 'upcoming' && (w.state === 'open' || canEditPast)
                                                return (
                                                  <td
                                                    key={w.id}
                                                    className={`hx-plan-cell ${w.sequence === focusWeek ? 'is-focus' : ''} ${w.state !== 'open' && !isPlanMode ? 'is-locked' : ''}`}
                                                  >
                                                    <div className="hx-plan-cell-inner">
                                                      {!isPlanMode && (
                                                        <div className="hx-week-plan-banner">
                                                          {woredaCellValue(row, woreda.id, w.id, w.sequence, 'plan')}
                                                        </div>
                                                      )}
                                                      <input
                                                        type="number"
                                                        min="0"
                                                        step="any"
                                                        className={`hx-plan-input ${isPlanMode ? 'is-plan-target' : ''}`}
                                                        disabled={!canInput}
                                                        value={val === 0 && woredaDrafts[dKey] === undefined ? '' : val}
                                                        placeholder="0"
                                                        onChange={(e) =>
                                                          setWoredaDrafts((prev) => ({
                                                            ...prev,
                                                            [dKey]: Number(e.target.value),
                                                          }))
                                                        }
                                                      />
                                                    </div>
                                                  </td>
                                                )
                                              })}
                                              {!isPlanMode && <td className="hx-plan-num hx-plan-wow">—</td>}
                                              {SHOW_FORECAST && <td className="hx-plan-pace-col">—</td>}
                                              {effectiveManage && <td className="hx-plan-actions-cell">—</td>}
                                            </tr>
                                          )
                                        })}
                                      </Fragment>
                                      )
                                    })}
                                    {matchingPreviews.map((pDraft) =>
                                      renderPreviewRow({
                                        draft: pDraft,
                                        isFirstRowOfOffice: false,
                                      }),
                                    )}
                                  </Fragment>
                                )
                              })}
                              {Object.entries(groupPreviewsByGoal(officeNewGoalPreviews)).map(
                                ([goalName, groupItems]) => {
                                  return groupItems.map((pDraft, pIdx) => {
                                    const isFirstOfOffice = office.goals.length === 0 && pIdx === 0
                                    const goalCellNode =
                                      pIdx === 0 ? (
                                        <td rowSpan={groupItems.length} className="hx-plan-goal is-preview-cell">
                                          <div className="hx-plan-goal-wrap">
                                            <strong>{goalName}</strong>
                                            <span className="hx-preview-pill">{lab('New Goal', 'አዲስ ግብ')}</span>
                                          </div>
                                        </td>
                                      ) : null
                                    return renderPreviewRow({
                                      draft: pDraft,
                                      isFirstRowOfOffice: isFirstOfOffice,
                                      clusterCellNode: isFirstOfOffice ? clusterCellNode() : null,
                                      officeCellNode: isFirstOfOffice ? officeCell(officeTotalSpan) : null,
                                      goalCellNode,
                                    })
                                  })
                                },
                              )}
                              {effectiveManage && canManagePlan && addGoalFor === office.id && (
                                <AddGoalRow
                                  locale={locale}
                                  officeName={office.office}
                                  colSpan={columnCount - (showClusterColumn ? 1 : 0)}
                                  onSave={(title, titleAm, code) => handleAddGoal(office.id, title, titleAm, code)}
                                  onCancel={() => setAddGoalFor(null)}
                                />
                              )}
                              {effectiveManage && canManagePlan && addJobFor?.officeId === office.id && (
                                <AddJobForm
                                  locale={locale}
                                  officeId={office.id}
                                  officeName={office.office}
                                  defaultGoal={addJobFor.defaultGoal}
                                  goals={office.goals.map((item) => ({ id: item.id, title: item.goal }))}
                                  units={(bootstrap?.units ?? []).map((unit) => ({
                                    code: unit.code,
                                    label: unit.label,
                                    symbol: unit.symbol,
                                  }))}
                                  woredas={(bootstrap?.woredas ?? []).filter((w) => w.office_id === office.id)}
                                  colSpan={columnCount - (showClusterColumn ? 1 : 0)}
                                  onSave={saveJob}
                                  onCancel={() => setAddJobFor(null)}
                                />
                              )}
                            </Fragment>
                          )
                        })}
                        {effectiveManage && canManageStructure && addOfficeFor === cluster.id && (
                          <AddOfficeRow
                            locale={locale}
                            clusterName={cluster.name}
                            colSpan={columnCount}
                            onSave={(name, nameAm, code) => handleAddOffice(cluster.id, name, nameAm, code)}
                            onCancel={() => setAddOfficeFor(null)}
                          />
                        )}
                      </>
                    )}
                  </Fragment>
                )
              })}
              {isPlanMode && unattachedPreviews.length > 0 && (
                <Fragment key="unattached-previews">
                  {Object.entries(groupPreviewsByGoal(unattachedPreviews)).map(([goalName, groupItems], groupIdx) => {
                    return groupItems.map((pDraft, pIdx) => {
                      const isFirstRow = groupIdx === 0 && pIdx === 0
                      const clusterNode =
                        isFirstRow && showClusterColumn ? (
                          <td rowSpan={unattachedPreviews.length} className="hx-plan-cluster is-sticky-cluster is-preview-cell">
                            <div className="hx-cluster-cell">
                              <i className="hx-cluster-swatch color-teal" />
                              <strong>
                                {clusters.find((c) => c.id === pDraft.clusterId)?.name || lab('Target Cluster', 'ዒላማ ክላስተር')}
                              </strong>
                              <span className="hx-preview-pill">{lab('Preview', 'ቅድመ እይታ')}</span>
                            </div>
                          </td>
                        ) : null
                      const officeNode = isFirstRow ? (
                        <td rowSpan={unattachedPreviews.length} className="hx-plan-office is-sticky-office is-preview-cell">
                          <div className="hx-office-cell">
                            <div className="hx-office-copy">
                              <strong>{pDraft.officeName}</strong>
                              <span className="hx-preview-pill">{lab('New Office', 'አዲስ ጽ/ቤት')}</span>
                            </div>
                          </div>
                        </td>
                      ) : null
                      const goalNode =
                        pIdx === 0 ? (
                          <td rowSpan={groupItems.length} className="hx-plan-goal is-preview-cell">
                            <div className="hx-plan-goal-wrap">
                              <strong>{goalName}</strong>
                              <span className="hx-preview-pill">{lab('New Goal', 'አዲስ ግብ')}</span>
                            </div>
                          </td>
                        ) : null
                      return renderPreviewRow({
                        draft: pDraft,
                        isFirstRowOfOffice: isFirstRow,
                        clusterCellNode: clusterNode,
                        officeCellNode: officeNode,
                        goalCellNode: goalNode,
                      })
                    })
                  })}
                </Fragment>
              )}
              {!rows.length && (
                <tr>
                  <td colSpan={columnCount} className="hx-empty">
                    <CircleAlert size={16} />{' '}
                    {lab('No actions match this view. Adjust the filters.', 'በዚህ እይታ ምንም ተግባር አልተገኘም።')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {clusters.length > EXEC_PAGE_SIZE && (
          <Pagination
            count={clusters.length}
            limit={EXEC_PAGE_SIZE}
            offset={clusterOffset}
            onOffsetChange={setClusterOffset}
            locale={locale}
          />
        )}

        <ExecutionFooter
          locale={locale}
          rowsCount={rows.length}
          officesCount={clusters.reduce((sum, cluster) => sum + cluster.offices.length, 0)}
          completion={completion}
          dirtyCount={dirtyCount}
        />
      </div>

      <EditGoalModal
        locale={locale}
        editingGoal={editingGoal}
        goalTitle={goalTitle}
        setGoalTitle={setGoalTitle}
        goalTitleAm={goalTitleAm}
        setGoalTitleAm={setGoalTitleAm}
        goalBusy={goalBusy}
        onSave={handleSaveGoal}
        onDelete={handleDeleteGoal}
        onClose={() => setEditingGoal(null)}
      />

      {showAddClusterModal && (
        <AddClusterModal
          locale={locale}
          subcities={subcities}
          onSave={saveCluster}
          onClose={() => setShowAddClusterModal(false)}
        />
      )}

      {showAddMetricModal && (
        <AddMetricModal
          locale={locale}
          onSave={addMetric}
          onClose={() => setShowAddMetricModal(false)}
        />
      )}

      <PlanImportModal
        locale={locale}
        open={showImportModal}
        onClose={() => setShowImportModal(false)}
        currentQuarterLabel={selectedPlanQuarter
          ? `${selectedPlanQuarter.fiscalYear} ${formatCycleLabel(selectedPlanQuarter, locale)}`
          : undefined}
        onQuarterImported={setSelectedPlanQuarterId}
      />

      {migrateOpen && (
        <div className="hx-modal-overlay" role="dialog" aria-modal="true" onClick={() => !migrateState.isLoading && setMigrateOpen(false)}>
          <div className="hx-modal is-large" onClick={(e) => e.stopPropagation()}>
            <div className="hx-modal-head">
              <div>
                <h3>{lab('Migrate from Previous Quarter', 'ካለፈው ሩብ ዓመት አምጣ')}</h3>
                <p>
                  {lab(
                    'Copy only Goal, Objective, and Action Item (whole or partial). Targets and Woreda entries start fresh at 0.',
                    'ግብ፣ ዓላማ እና ተግባርን ብቻ (በሙሉ ወይም በከፊል) ያምጡ። ዒላማ እና የወረዳ ምደባ በ0 ይጀምራሉ።',
                  )}
                </p>
              </div>
              <button type="button" className="hx-modal-close" onClick={() => !migrateState.isLoading && setMigrateOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <div className="hx-modal-body">
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                <label style={{ display: 'grid', gap: 4, flex: '1 1 220px' }}>
                  <span style={{ fontWeight: 600, fontSize: 13 }}>{lab('Source Quarter', 'መነሻ ሩብ ዓመት')}</span>
                  <select
                    className="hx-select"
                    value={migrateSourceQuarterId ?? ''}
                    onChange={(e) => {
                      setMigrateSourceQuarterId(Number(e.target.value) || undefined)
                      setMigrateSelectedIds([])
                    }}
                  >
                    {planQuarters
                      .filter((q) => q.id !== planQuarterId)
                      .map((q) => (
                        <option key={q.id} value={q.id}>
                          {q.fiscalYear} · {formatCycleLabel(q, locale)}
                        </option>
                      ))}
                  </select>
                </label>

                <label style={{ display: 'grid', gap: 4, flex: '1 1 200px' }}>
                  <span style={{ fontWeight: 600, fontSize: 13 }}>{lab('Migration Scope', 'የዝውውር መጠን')}</span>
                  <select
                    className="hx-select"
                    value={migrateMode}
                    onChange={(e) => {
                      const next = e.target.value as 'whole' | 'partial'
                      setMigrateMode(next)
                      if (next === 'partial' && migrateSelectedIds.length === 0) {
                        setMigrateSelectedIds((migrateSourceData?.rows ?? []).map((r) => r.id))
                      }
                    }}
                  >
                    <option value="whole">{lab('Whole (All Goals & Actions)', 'በሙሉ (ሁሉም ግቦች እና ተግባራት)')}</option>
                    <option value="partial">{lab('Partial (Select specific items)', 'በከፊል (ተመርጠው የሚገቡ)')}</option>
                  </select>
                </label>
              </div>

              {migrateMode === 'partial' && (
                <div style={{ display: 'grid', gap: 8 }}>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <button
                      type="button"
                      className="hx-btn hx-btn-ghost hx-btn-tiny"
                      onClick={() => setMigrateSelectedIds((migrateSourceData?.rows ?? []).map((r) => r.id))}
                    >
                      {lab('Select all', 'ሁሉንም ምረጥ')}
                    </button>
                    <button
                      type="button"
                      className="hx-btn hx-btn-ghost hx-btn-tiny"
                      onClick={() => setMigrateSelectedIds([])}
                    >
                      {lab('Clear all', 'ሁሉንም አጽዳ')}
                    </button>
                    <span className="hx-muted" style={{ fontSize: 12 }}>
                      {migrateSelectedIds.length} / {(migrateSourceData?.rows ?? []).length} {lab('selected', 'ተመርጠዋል')}
                    </span>
                  </div>
                  <div
                    style={{
                      display: 'grid',
                      gap: 6,
                      maxHeight: 260,
                      overflowY: 'auto',
                      padding: 10,
                      border: '1px solid var(--hx-line)',
                      borderRadius: 8,
                    }}
                  >
                    {(migrateSourceData?.rows ?? []).map((r) => {
                      const checked = migrateSelectedIds.includes(r.id)
                      return (
                        <label
                          key={r.id}
                          style={{ display: 'flex', alignItems: 'flex-start', gap: 8, cursor: 'pointer', fontSize: 12.5 }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setMigrateSelectedIds((prev) =>
                                e.target.checked ? [...prev, r.id] : prev.filter((id) => id !== r.id),
                              )
                            }
                          />
                          <span>
                            <strong>{r.office}</strong> · {r.goal}
                            {r.vision ? ` — ${r.vision}` : ''} → <em>{r.action}</em>
                          </span>
                        </label>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="hx-modal-foot">
              <button type="button" className="hx-btn hx-btn-ghost" onClick={() => !migrateState.isLoading && setMigrateOpen(false)}>
                {lab('Cancel', 'ሰርዝ')}
              </button>
              <button
                type="button"
                className="hx-btn hx-btn-primary"
                disabled={
                  migrateState.isLoading ||
                  !planQuarterId ||
                  !migrateSourceQuarterId ||
                  (migrateMode === 'partial' && migrateSelectedIds.length === 0)
                }
                onClick={async () => {
                  if (!planQuarterId || !migrateSourceQuarterId) return
                  try {
                    const res = await migrateQuarterPlan({
                      target_quarter_id: planQuarterId,
                      source_quarter_id: migrateSourceQuarterId,
                      action_ids: migrateMode === 'partial' ? migrateSelectedIds : undefined,
                    }).unwrap()
                    notify(
                      lab(
                        `Migrated ${res.migrated_goals} goal(s) and ${res.migrated_actions} action(s).`,
                        `${res.migrated_goals} ግብ(ዎች) እና ${res.migrated_actions} ተግባር(ራት) ተዛውረዋል።`,
                      ),
                    )
                    setMigrateOpen(false)
                  } catch (cause) {
                    notify(errorMessage(cause))
                  }
                }}
              >
                {migrateState.isLoading ? lab('Migrating…', 'በማዛወር ላይ…') : lab('Migrate', 'አዛውር')}
              </button>
            </div>
          </div>
        </div>
      )}

      {assigningWoredas && (() => {
        const dbWoredas = woredasForOffice(assigningWoredas.row.office_id)
        const fixedPool = Array.from({ length: 14 }, (_, i) => {
          const n = String(i + 1).padStart(2, '0')
          return {
            id: -(i + 1),
            name: `Woreda ${n}`,
            name_am: `ወረዳ ${n}`,
            code: `W${n}`,
            office_id: assigningWoredas.row.office_id,
            office: assigningWoredas.row.office,
            cluster_id: assigningWoredas.row.cluster_id,
          }
        })
        const pool = [...dbWoredas]
        const existingCodes = new Set(dbWoredas.map((w) => (w.code || '').trim().toUpperCase()))
        const existingNames = new Set(dbWoredas.map((w) => w.name.trim().toLowerCase()))
        for (const fw of fixedPool) {
          if (!existingCodes.has(fw.code) && !existingNames.has(fw.name.toLowerCase())) {
            pool.push(fw)
          }
        }
        pool.sort((a, b) => a.name.localeCompare(b.name))
        const halfIdx = Math.ceil(pool.length / 2)
        const selIds = assigningWoredas.selectedIds
        return (
          <div className="hx-modal-overlay" role="dialog" aria-modal="true" onClick={() => !assignBusy && setAssigningWoredas(null)}>
            <div className="hx-modal" onClick={(e) => e.stopPropagation()}>
              <div className="hx-modal-head">
                <div>
                  <h3>{lab('Assign Woredas to Action', 'ለተግባሩ ወረዳዎችን መድብ')}</h3>
                  <p>{assigningWoredas.row.action}</p>
                </div>
                <button type="button" className="hx-modal-close" onClick={() => !assignBusy && setAssigningWoredas(null)}>
                  <X size={16} />
                </button>
              </div>

              <div className="hx-modal-body">
                <label style={{ display: 'grid', gap: 4 }}>
                  <span style={{ fontWeight: 600, fontSize: 13 }}>{lab('Execution Scope', 'የአፈጻጸም ደረጃ')}</span>
                  <select
                    className="hx-select"
                    value={assigningWoredas.level}
                    onChange={(e) => {
                      const next = e.target.value as 'OFFICE' | 'WOREDA'
                      setAssigningWoredas((prev) =>
                        prev ? { ...prev, level: next, selectedIds: next === 'OFFICE' ? [] : prev.selectedIds } : null,
                      )
                    }}
                  >
                    <option value="OFFICE">{lab('Office level (no Woredas)', 'የጽ/ቤት ደረጃ (ወረዳ የለም)')}</option>
                    <option value="WOREDA">{lab('Include Woredas', 'ወረዳዎችን ያካትታል')}</option>
                  </select>
                </label>

                {assigningWoredas.level === 'WOREDA' && (
                  <div style={{ display: 'grid', gap: 8 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      <button
                        type="button"
                        className="hx-btn hx-btn-ghost hx-btn-tiny"
                        onClick={() =>
                          setAssigningWoredas((prev) => (prev ? { ...prev, selectedIds: pool.map((w) => w.id) } : null))
                        }
                      >
                        {lab('All', 'ሁሉንም')}
                      </button>
                      <button
                        type="button"
                        className="hx-btn hx-btn-ghost hx-btn-tiny"
                        onClick={() =>
                          setAssigningWoredas((prev) =>
                            prev ? { ...prev, selectedIds: pool.slice(0, halfIdx).map((w) => w.id) } : null,
                          )
                        }
                      >
                        {lab('1st Half', '1ኛ ግማሽ')}
                      </button>
                      <button
                        type="button"
                        className="hx-btn hx-btn-ghost hx-btn-tiny"
                        onClick={() =>
                          setAssigningWoredas((prev) =>
                            prev ? { ...prev, selectedIds: pool.slice(halfIdx).map((w) => w.id) } : null,
                          )
                        }
                      >
                        {lab('2nd Half', '2ኛ ግማሽ')}
                      </button>
                      <button
                        type="button"
                        className="hx-btn hx-btn-ghost hx-btn-tiny"
                        onClick={() =>
                          setAssigningWoredas((prev) => (prev ? { ...prev, selectedIds: [] } : null))
                        }
                      >
                        {lab('None', 'ምንም')}
                      </button>
                    </div>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
                        gap: 6,
                        padding: 10,
                        border: '1px solid var(--hx-line)',
                        borderRadius: 8,
                        maxHeight: 240,
                        overflowY: 'auto',
                      }}
                    >
                      {pool.map((w) => {
                        const checked = selIds.includes(w.id)
                        return (
                          <label key={w.id} style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 13 }}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const next = e.target.checked
                                  ? [...selIds, w.id]
                                  : selIds.filter((id) => id !== w.id)
                                setAssigningWoredas((prev) => (prev ? { ...prev, selectedIds: next } : null))
                              }}
                            />
                            <span>{locale === 'am' && w.name_am ? w.name_am : w.name}</span>
                          </label>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="hx-modal-foot">
                <button type="button" className="hx-btn hx-btn-ghost" onClick={() => !assignBusy && setAssigningWoredas(null)}>
                  {lab('Cancel', 'ሰርዝ')}
                </button>
                <button
                  type="button"
                  className="hx-btn hx-btn-primary"
                  disabled={assignBusy || (assigningWoredas.level === 'WOREDA' && selIds.length === 0)}
                  onClick={async () => {
                    setAssignBusy(true)
                    const posIds = selIds.filter((id) => id > 0)
                    const codes = selIds
                      .filter((id) => id < 0)
                      .map((id) => `W${String(Math.abs(id)).padStart(2, '0')}`)
                    const ok = await editAction(assigningWoredas.row.id, {
                      execution_level: assigningWoredas.level,
                      woreda_ids: assigningWoredas.level === 'WOREDA' && posIds.length > 0 ? posIds : undefined,
                      woreda_codes: assigningWoredas.level === 'WOREDA' && codes.length > 0 ? codes : undefined,
                      quarter_id: planQuarterId,
                    })
                    setAssignBusy(false)
                    if (ok) {
                      if (assigningWoredas.level === 'WOREDA') {
                        setExpandedWoredaRows((prev) => ({ ...prev, [assigningWoredas.row.id]: true }))
                      }
                      setAssigningWoredas(null)
                    }
                  }}
                >
                  {assignBusy ? lab('Saving…', 'በማስቀመጥ ላይ…') : lab('Save Assignment', 'ምደባን አስቀምጥ')}
                </button>
              </div>
            </div>
          </div>
        )
      })()}
    </section>
  )
}

function wowCell(value: number) {
  const up = value >= 0
  return (
    <span className={`hx-wow ${up ? 'is-up' : 'is-down'}`}>
      {up ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
      {Math.abs(value) < 0.05 ? '0' : Math.abs(value).toFixed(1)}%
    </span>
  )
}
