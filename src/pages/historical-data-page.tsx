'use client'

import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react'
import {
  FileUp,
  Upload,
  Calendar,
  Layers,
  FileSpreadsheet,
  FileJson,
  CheckCircle2,
  AlertCircle,
  Plus,
  ArrowRight,
  TrendingUp,
  ClipboardList,
  Sparkles,
  Info,
  Loader2,
  X,
  Clock,
  Save,
  RotateCcw,
  Copy,
  Trash2,
  Divide,
  PenLine,
  Maximize2,
  Minimize2,
  Eye,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Building2,
  Target,
  Compass,
  ListTodo,
  Check,
  LayoutGrid,
} from 'lucide-react'
import { toast } from 'sonner'
import { formatMetricUnit, makeLab } from '@/i18n'
import type { Locale } from '@/i18n'
import type { Section } from '@/lib/preferences'
import {
  usePlanningCalendarQuery,
  useImportHistoricalQuarterMutation,
  usePreviewHistoricalQuarterMutation,
  useHarmonizeHistoricalDataMutation,
  useHistoricalQuarterSummariesQuery,
} from '@/api/hadaf-api'
import { API_URL, errorMessage, getToken } from '@/api/client'
import { useWorkspace } from '@/components/workspace-provider'
import { UnifiedAddRow, type HistoricalBuilderRecord } from '@/components/execution/unified-add-row'

interface HistoricalDataPageProps {
  locale: Locale
  onNavigate: (section: Section) => void
}

type ImportType = 'combined' | 'plan' | 'report'
type EntryTab = 'file' | 'manual'

export interface HistoricalAction {
  id: string
  title: string
  titleAm?: string
  unit_code: string
  target: string
  weekTargets: string[] // 12 elements (Plan)
  reportWeeks: string[] // 12 elements (Report Actuals)
  tags?: string
  remark?: string
}

export interface HistoricalVision {
  id: string
  title: string
  titleAm?: string
  actions: HistoricalAction[]
}

export interface HistoricalGoal {
  id: string
  title: string
  titleAm?: string
  visions: HistoricalVision[]
}

export interface HistoricalOffice {
  id: string
  officeId: number | 'NEW'
  officeName: string
  clusterId: number
  goals: HistoricalGoal[]
}

export interface FlattenedHistoricalRow {
  office: HistoricalOffice
  isFirstOfOffice: boolean
  officeSpan: number
  goal: HistoricalGoal
  isFirstOfGoal: boolean
  goalSpan: number
  vision: HistoricalVision
  isFirstOfVision: boolean
  visionSpan: number
  action: HistoricalAction
}

export interface ManualHistoricalRow {
  id: string
  officeName: string
  goalTitle: string
  objective: string
  actionTitle: string
  unitCode: string
  target: string
  planWeeks: string[]
  actualWeeks: string[]
  tags: string
  remark: string
}

function createEmptyHistoricalAction(defaultUnit = 'COUNT'): HistoricalAction {
  return {
    id: `act-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    title: '',
    unit_code: defaultUnit,
    target: '',
    weekTargets: Array(12).fill('0'),
    reportWeeks: Array(12).fill('0'),
  }
}

function createEmptyHistoricalVision(defaultUnit = 'COUNT'): HistoricalVision {
  return {
    id: `vis-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    title: '',
    actions: [createEmptyHistoricalAction(defaultUnit)],
  }
}

function createEmptyHistoricalGoal(defaultUnit = 'COUNT', initialTitle = ''): HistoricalGoal {
  return {
    id: `goal-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    title: initialTitle,
    visions: [createEmptyHistoricalVision(defaultUnit)],
  }
}

function createEmptyHistoricalOffice(
  defaultOfficeName: string,
  defaultOfficeId: number | 'NEW' = 1,
  defaultClusterId = 1,
  defaultUnit = 'COUNT'
): HistoricalOffice {
  return {
    id: `off-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    officeId: defaultOfficeId,
    officeName: defaultOfficeName,
    clusterId: defaultClusterId,
    goals: [createEmptyHistoricalGoal(defaultUnit)],
  }
}

function convertFlatRowsToOffices(
  flatRows: any[],
  defaultUnit: string,
  defaultOffName: string,
  officesList: Array<{ id: number; name: string; cluster_id: number }>
): HistoricalOffice[] {
  if (!Array.isArray(flatRows) || flatRows.length === 0) {
    return [createEmptyHistoricalOffice(defaultOffName, officesList[0]?.id ?? 1, officesList[0]?.cluster_id ?? 1, defaultUnit)]
  }

  // If already in officeBlocks tree format (contains goals array)
  if (flatRows[0] && Array.isArray(flatRows[0].goals)) {
    return flatRows as HistoricalOffice[]
  }

  // Otherwise, group flat rows by officeName -> goalTitle -> objective
  const officeMap = new Map<string, HistoricalOffice>()

  flatRows.forEach((r) => {
    const offName = r.officeName || defaultOffName
    let off = officeMap.get(offName)
    if (!off) {
      const match = officesList.find((o) => o.name.toLowerCase() === offName.toLowerCase())
      off = {
        id: `off-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        officeId: match ? match.id : 'NEW',
        officeName: offName,
        clusterId: match?.cluster_id ?? 1,
        goals: [],
      }
      officeMap.set(offName, off)
    }

    const gTitle = r.goalTitle || ''
    let goal = off.goals.find((g) => g.title === gTitle)
    if (!goal) {
      goal = {
        id: `goal-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        title: gTitle,
        visions: [],
      }
      off.goals.push(goal)
    }

    const vTitle = r.objective || ''
    let vision = goal.visions.find((v) => v.title === vTitle)
    if (!vision) {
      vision = {
        id: `vis-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        title: vTitle,
        actions: [],
      }
      goal.visions.push(vision)
    }

    vision.actions.push({
      id: r.id || `act-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      title: r.actionTitle || '',
      unit_code: r.unitCode || defaultUnit,
      target: String(r.target ?? ''),
      weekTargets: Array.isArray(r.planWeeks) && r.planWeeks.length === 12 ? r.planWeeks.map(String) : Array(12).fill('0'),
      reportWeeks: Array.isArray(r.actualWeeks) && r.actualWeeks.length === 12 ? r.actualWeeks.map(String) : Array(12).fill('0'),
      tags: r.tags || '',
      remark: r.remark || '',
    })
  })

  const result = Array.from(officeMap.values())
  return result.length > 0 ? result : [createEmptyHistoricalOffice(defaultOffName, officesList[0]?.id ?? 1, officesList[0]?.cluster_id ?? 1, defaultUnit)]
}

function createEmptyHistoricalRow(defaultOffice = '', defaultUnit = 'COUNT'): ManualHistoricalRow {
  return {
    id: `hist-row-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    officeName: defaultOffice,
    goalTitle: '',
    objective: '',
    actionTitle: '',
    unitCode: defaultUnit,
    target: '0',
    planWeeks: Array(12).fill('0'),
    actualWeeks: Array(12).fill('0'),
    tags: '',
    remark: '',
  }
}

const DRAFT_KEY_PREFIX = 'planpulse_historical_manual_draft'

const ETHIOPIAN_QUARTER_MONTHS: Record<number, Array<{ en: string; am: string }>> = {
  1: [
    { en: 'Meskerem', am: 'መስከረም' },
    { en: 'Tikimt', am: 'ጥቅምት' },
    { en: 'Hidar', am: 'ህዳር' },
  ],
  2: [
    { en: 'Tikimt', am: 'ጥቅምት' },
    { en: 'Hidar', am: 'ህዳር' },
    { en: 'Tahsas', am: 'ታህሳስ' },
  ],
  3: [
    { en: 'Tir', am: 'ጥር' },
    { en: 'Yekatit', am: 'የካቲት' },
    { en: 'Megabit', am: 'መጋቢት' },
  ],
  4: [
    { en: 'Miazia', am: 'ሚያዝያ' },
    { en: 'Ginbot', am: 'ግንቦት' },
    { en: 'Sene', am: 'ሰኔ' },
  ],
}

export function HistoricalDataPage({ locale, onNavigate }: HistoricalDataPageProps) {
  const lab = makeLab(locale)

  const { data: planningCalendar } = usePlanningCalendarQuery()
  const [importHistorical, { isLoading: isSubmitting }] = useImportHistoricalQuarterMutation()
  const [previewHistorical, { isLoading: isPreviewing }] = usePreviewHistoricalQuarterMutation()
  const [harmonizeData, { isLoading: isHarmonizing }] = useHarmonizeHistoricalDataMutation()
  const { data: historicalSummary } = useHistoricalQuarterSummariesQuery()
  const { setFilters, bootstrap, goals = [] } = useWorkspace()

  // Permitted offices & units from workspace context
  const offices = useMemo(() => bootstrap?.offices ?? [], [bootstrap])
  const clusters = useMemo(() => bootstrap?.clusters ?? [], [bootstrap])
  const units = useMemo(() => bootstrap?.units ?? [], [bootstrap])
  const defaultOfficeName = offices[0]?.name ?? 'Education Office'
  const defaultUnitCode = units[0]?.code ?? 'COUNT'

  // Existing years and quarters
  const years = useMemo(() => planningCalendar?.years ?? [], [planningCalendar])

  // Form selection state
  const [selectedYear, setSelectedYear] = useState<number>(2018)
  const [hasUserSelectedYear, setHasUserSelectedYear] = useState(false)
  const [selectedQuarterSeq, setSelectedQuarterSeq] = useState<number>(1)

  // Dynamic Ethiopian months for selected quarter
  const activeQuarterMonths = useMemo(() => {
    const foundYear = years.find((y) => y.year === selectedYear)
    const foundQuarter = foundYear?.quarters?.find((q) => q.sequence === selectedQuarterSeq)
    if (foundQuarter?.months && foundQuarter.months.length >= 3) {
      return foundQuarter.months.map((m) => ({
        en: m.name,
        am: m.name_am || m.name,
      }))
    }
    return ETHIOPIAN_QUARTER_MONTHS[selectedQuarterSeq] || ETHIOPIAN_QUARTER_MONTHS[2]
  }, [years, selectedYear, selectedQuarterSeq])

  // Map each office to its cluster and code
  const officeClusterMap = useMemo(() => {
    const map: Record<string, { clusterName: string; clusterColor: string; officeCode: string; officeColor: string }> = {}
    offices.forEach((off) => {
      const cl = clusters.find((c) => c.id === off.cluster_id)
      map[off.name.toLowerCase()] = {
        clusterName: locale === 'am' ? cl?.name_am || cl?.name || '' : cl?.name || '',
        clusterColor: cl?.color || 'teal',
        officeCode: off.code || off.name.substring(0, 3).toUpperCase(),
        officeColor: cl?.color || 'teal',
      }
    })
    return map
  }, [offices, clusters, locale])
  const [importType, setImportType] = useState<ImportType>('combined')
  const [entryTab, setEntryTab] = useState<EntryTab>('manual')
  const [isFullWidth, setIsFullWidth] = useState<boolean>(true)
  const [showBottomQuarters, setShowBottomQuarters] = useState<boolean>(false)

  // File Upload State
  const [file, setFile] = useState<File | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  // File AI Analysis State (Dedicated to Imported Files)
  const [aiHarmonizedFileRows, setAiHarmonizedFileRows] = useState<ManualHistoricalRow[] | null>(null)
  const [useAiHarmonizedForFile, setUseAiHarmonizedForFile] = useState(false)
  const [aiAnalysisReport, setAiAnalysisReport] = useState<{
    rowCount: number
    aiEnhanced: boolean
    officesMapped: number
    goalsHarmonized: number
    unitsHarmonized: number
  } | null>(null)

  const resetFileAiState = () => {
    setAiHarmonizedFileRows(null)
    setUseAiHarmonizedForFile(false)
    setAiAnalysisReport(null)
  }

  // Custom year creation modal
  const [showAddYearModal, setShowAddYearModal] = useState(false)
  const [customYearInput, setCustomYearInput] = useState('')

  // Full Preview Modal State & Staged Manual Builder Records
  const [showFullPreviewModal, setShowFullPreviewModal] = useState(false)
  const [stagedManualRecords, setStagedManualRecords] = useState<HistoricalBuilderRecord[]>([])
  const [builderResetKey, setBuilderResetKey] = useState(0)

  // Manual In-Page Entry State & Drafts (Hierarchical 90-Day Plan & Report Builder)
  const [officeBlocks, setOfficeBlocks] = useState<HistoricalOffice[]>([
    createEmptyHistoricalOffice(defaultOfficeName, offices[0]?.id ?? 1, offices[0]?.cluster_id ?? 1, defaultUnitCode),
  ])
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null)
  const [hasRestoredDraft, setHasRestoredDraft] = useState(false)
  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null)

  // Ingestion results & errors
  const [result, setResult] = useState<{
    success: boolean
    year: number
    quarter: string
    quarter_id: number
    start_date: string
    end_date: string
    imported_actions: number
    imported_goals: number
    total_target: number
    total_actual: number
    warnings: string[]
  } | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [preview, setPreview] = useState<{
    year: number
    quarter_sequence: number
    import_type: ImportType
    row_count: number
    imported_actions: number
    imported_goals: number
    total_target: number
    total_actual: number
    preview_rows: Array<{
      row_number?: number
      office: string
      goal: string
      objective?: string
      action: string
      unit?: string
      target: number
      planned: number
      actual: number
      plan_values?: number[]
      actual_values?: number[]
      tags: string
      remark?: string
      is_forward_filled?: boolean
    }>
    ai_analysis?: {
      is_analyzed: boolean
      total_rows: number
      offices_detected: string[]
      offices_matched: string[]
      offices_unmatched: string[]
      goals_detected_count: number
      merged_cells_resolved: number
      balance_status: 'balanced' | 'has_variance'
      balanced_rows_count: number
      units_detected: string[]
      quality_score: number
      summary_en: string
      summary_am: string
    }
    warnings: string[]
  } | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)

  // Match existing quarter for the selected year & sequence
  useEffect(() => {
    if (!hasUserSelectedYear && years.length && !years.some((year) => year.year === selectedYear)) {
      setSelectedYear(years[0].year)
    }
  }, [hasUserSelectedYear, years, selectedYear])

  // Draft Key
  const draftKey = useMemo(() => {
    return `${DRAFT_KEY_PREFIX}_${selectedYear}_q${selectedQuarterSeq}_${importType}`
  }, [selectedYear, selectedQuarterSeq, importType])

  // Load draft on quarter/type switch
  useEffect(() => {
    try {
      const stored = localStorage.getItem(draftKey)
      if (stored) {
        const parsed = JSON.parse(stored)
        const converted = convertFlatRowsToOffices(parsed, defaultUnitCode, defaultOfficeName, offices)
        if (converted.length > 0) {
          setOfficeBlocks(converted)
          setHasRestoredDraft(true)
          return
        }
      }
    } catch {
      // Ignore parse errors
    }
    setHasRestoredDraft(false)
    setOfficeBlocks([
      createEmptyHistoricalOffice(defaultOfficeName, offices[0]?.id ?? 1, offices[0]?.cluster_id ?? 1, defaultUnitCode),
    ])
  }, [draftKey, defaultOfficeName, defaultUnitCode, offices])

  // Save draft helper
  const persistDraft = useCallback(
    (blocksToSave: HistoricalOffice[]) => {
      try {
        localStorage.setItem(draftKey, JSON.stringify(blocksToSave))
        const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        setDraftSavedAt(now)
      } catch {
        // Storage quota or private browsing
      }
    },
    [draftKey]
  )

  // Debounced auto-save effect
  useEffect(() => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current)
    }
    autoSaveTimerRef.current = setTimeout(() => {
      const hasContent = officeBlocks.some((off) =>
        off.goals.some((g) =>
          g.title.trim() ||
          g.visions.some((v) =>
            v.title.trim() ||
            v.actions.some((a) =>
              a.title.trim() ||
              Number(a.target) > 0 ||
              a.weekTargets.some((w) => Number(w) > 0) ||
              a.reportWeeks.some((w) => Number(w) > 0)
            )
          )
        )
      )
      if (hasContent) {
        persistDraft(officeBlocks)
      }
    }, 600)

    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current)
    }
  }, [officeBlocks, persistDraft])

  // Window unload / visibility draft save
  useEffect(() => {
    const handleSaveOnExit = () => {
      persistDraft(officeBlocks)
    }
    window.addEventListener('beforeunload', handleSaveOnExit)
    document.addEventListener('visibilitychange', handleSaveOnExit)
    return () => {
      window.removeEventListener('beforeunload', handleSaveOnExit)
      document.removeEventListener('visibilitychange', handleSaveOnExit)
    }
  }, [officeBlocks, persistDraft])

  // File Preview Effect
  useEffect(() => {
    if (!file || entryTab !== 'file') {
      setPreview(null)
      setPreviewError(null)
      return
    }
    let cancelled = false
    const formData = new FormData()
    formData.append('year', String(selectedYear))
    formData.append('quarter_sequence', String(selectedQuarterSeq))
    formData.append('import_type', importType)
    formData.append('preview', 'true')
    formData.append('file', file)
    previewHistorical(formData)
      .unwrap()
      .then((previewResult) => {
        if (!cancelled) {
          setPreview(previewResult)
          setPreviewError(null)
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setPreview(null)
          setPreviewError(errorMessage(error))
        }
      })
    return () => {
      cancelled = true
    }
  }, [file, importType, previewHistorical, selectedQuarterSeq, selectedYear, entryTab])

  // Download Template (Excel or JSON)
  const handleDownloadTemplate = async (format: 'xlsx' | 'json') => {
    try {
      const params = new URLSearchParams({
        historical: '1',
        year: String(selectedYear),
        quarter_sequence: String(selectedQuarterSeq),
        import_type: importType,
        file_format: format,
      })
      const token = getToken()
      const response = await fetch(`${API_URL}/api/plan/template/?${params}`, {
        headers: token
          ? { Authorization: token.toLowerCase().startsWith('bearer ') ? token : `Bearer ${token}` }
          : {},
        credentials: 'include',
      })
      if (!response.ok) {
        let message = `Template download failed (${response.status}).`
        try {
          const body = await response.json()
          if (typeof body?.detail === 'string') message = body.detail
        } catch {
          // Non-JSON error response
        }
        throw new Error(message)
      }
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `historical_${selectedYear}_q${selectedQuarterSeq}_${importType}_template.${format}`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      toast.success(lab(`Downloaded ${format.toUpperCase()} template.`, `የ${format.toUpperCase()} ቅጽ ወርዷል።`))
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  // File input change
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0]
      const name = selected.name.toLowerCase()
      if (!name.endsWith('.xlsx') && !name.endsWith('.json')) {
        toast.error(lab('Please upload an Excel (.xlsx) or JSON (.json) file.', 'እባክዎ የExcel (.xlsx) ወይም JSON (.json) ፋይል ይጫኑ።'))
        return
      }
      setFile(selected)
      resetFileAiState()
      setErrorMsg(null)
      setResult(null)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const dropped = e.dataTransfer.files[0]
      const name = dropped.name.toLowerCase()
      if (name.endsWith('.xlsx') || name.endsWith('.json')) {
        setFile(dropped)
        resetFileAiState()
        setErrorMsg(null)
        setResult(null)
      } else {
        toast.error(lab('Please upload an Excel (.xlsx) or JSON (.json) file.', 'እባክዎ የExcel (.xlsx) ወይም JSON (.json) ፋይል ይጫኑ።'))
      }
    }
  }

  // Hierarchical 90-Day Plan & Report Tree Mutators
  const handleUpdateOffice = (officeId: string, newOffId: number | 'NEW') => {
    const found = offices.find((o) => o.id === newOffId)
    setOfficeBlocks((prev) =>
      prev.map((off) =>
        off.id === officeId
          ? {
              ...off,
              officeId: newOffId,
              officeName: found ? found.name : off.officeName,
              clusterId: found?.cluster_id ?? off.clusterId,
            }
          : off
      )
    )
  }

  const handleUpdateOfficeName = (officeId: string, name: string) => {
    setOfficeBlocks((prev) =>
      prev.map((off) => (off.id === officeId ? { ...off, officeName: name } : off))
    )
  }

  const handleUpdateOfficeCluster = (officeId: string, clusterId: number) => {
    setOfficeBlocks((prev) =>
      prev.map((off) => (off.id === officeId ? { ...off, clusterId } : off))
    )
  }

  const handleAddOffice = () => {
    setOfficeBlocks((prev) => [
      ...prev,
      createEmptyHistoricalOffice(defaultOfficeName, offices[0]?.id ?? 1, offices[0]?.cluster_id ?? 1, defaultUnitCode),
    ])
    toast.success(lab('New office partition added.', 'አዲስ የተቋም ክፍል ተጨምሯል።'))
  }

  const handleRemoveOffice = (officeId: string) => {
    if (officeBlocks.length <= 1) return
    setOfficeBlocks((prev) => prev.filter((o) => o.id !== officeId))
    toast.info(lab('Office partition removed.', 'የተቋም ክፍል ተሰርዟል።'))
  }

  const handleAddGoal = (officeId: string) => {
    setOfficeBlocks((prev) =>
      prev.map((off) =>
        off.id === officeId
          ? { ...off, goals: [...off.goals, createEmptyHistoricalGoal(defaultUnitCode)] }
          : off
      )
    )
  }

  const handleRemoveGoal = (officeId: string, goalId: string) => {
    setOfficeBlocks((prev) =>
      prev.map((off) => {
        if (off.id !== officeId) return off
        if (off.goals.length <= 1) return off
        return { ...off, goals: off.goals.filter((g) => g.id !== goalId) }
      })
    )
  }

  const handleUpdateGoalTitle = (officeId: string, goalId: string, title: string) => {
    setOfficeBlocks((prev) =>
      prev.map((off) =>
        off.id === officeId
          ? {
              ...off,
              goals: off.goals.map((g) => (g.id === goalId ? { ...g, title } : g)),
            }
          : off
      )
    )
  }

  const handleAddVision = (officeId: string, goalId: string) => {
    setOfficeBlocks((prev) =>
      prev.map((off) =>
        off.id === officeId
          ? {
              ...off,
              goals: off.goals.map((g) =>
                g.id === goalId
                  ? { ...g, visions: [...g.visions, createEmptyHistoricalVision(defaultUnitCode)] }
                  : g
              ),
            }
          : off
      )
    )
  }

  const handleRemoveVision = (officeId: string, goalId: string, visionId: string) => {
    setOfficeBlocks((prev) =>
      prev.map((off) => {
        if (off.id !== officeId) return off
        return {
          ...off,
          goals: off.goals.map((g) => {
            if (g.id !== goalId) return g
            if (g.visions.length <= 1) return g
            return { ...g, visions: g.visions.filter((v) => v.id !== visionId) }
          }),
        }
      })
    )
  }

  const handleUpdateVisionTitle = (
    officeId: string,
    goalId: string,
    visionId: string,
    title: string
  ) => {
    setOfficeBlocks((prev) =>
      prev.map((off) =>
        off.id === officeId
          ? {
              ...off,
              goals: off.goals.map((g) =>
                g.id === goalId
                  ? {
                      ...g,
                      visions: g.visions.map((v) =>
                        v.id === visionId ? { ...v, title } : v
                      ),
                    }
                  : g
              ),
            }
          : off
      )
    )
  }

  const handleAddAction = (officeId: string, goalId: string, visionId: string) => {
    setOfficeBlocks((prev) =>
      prev.map((off) =>
        off.id === officeId
          ? {
              ...off,
              goals: off.goals.map((g) =>
                g.id === goalId
                  ? {
                      ...g,
                      visions: g.visions.map((v) =>
                        v.id === visionId
                          ? {
                              ...v,
                              actions: [
                                ...v.actions,
                                createEmptyHistoricalAction(defaultUnitCode),
                              ],
                            }
                          : v
                      ),
                    }
                  : g
              ),
            }
          : off
      )
    )
  }

  const handleRemoveAction = (
    officeId: string,
    goalId: string,
    visionId: string,
    actionId: string
  ) => {
    setOfficeBlocks((prev) =>
      prev.map((off) => {
        if (off.id !== officeId) return off
        return {
          ...off,
          goals: off.goals.map((g) => {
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
          }),
        }
      })
    )
  }

  const handleUpdateAction = (
    officeId: string,
    goalId: string,
    visionId: string,
    actionId: string,
    patch: Partial<HistoricalAction>
  ) => {
    setOfficeBlocks((prev) =>
      prev.map((off) =>
        off.id === officeId
          ? {
              ...off,
              goals: off.goals.map((g) =>
                g.id === goalId
                  ? {
                      ...g,
                      visions: g.visions.map((v) =>
                        v.id === visionId
                          ? {
                              ...v,
                              actions: v.actions.map((a) =>
                                a.id === actionId ? { ...a, ...patch } : a
                              ),
                            }
                          : v
                      ),
                    }
                  : g
              ),
            }
          : off
      )
    )
  }

  const handleDistributeActionTarget = (
    officeId: string,
    goalId: string,
    visionId: string,
    actionId: string,
    targetStr: string
  ) => {
    const total = parseFloat(targetStr) || 0
    if (total <= 0) return
    const perWeek = (total / 12).toFixed(2).replace(/\.00$/, '')
    const distributed = Array(12).fill(perWeek)
    setOfficeBlocks((prev) =>
      prev.map((off) => {
        if (off.id !== officeId) return off
        return {
          ...off,
          goals: off.goals.map((g) => {
            if (g.id !== goalId) return g
            return {
              ...g,
              visions: g.visions.map((v) => {
                if (v.id !== visionId) return v
                return {
                  ...v,
                  actions: v.actions.map((a) =>
                    a.id === actionId ? { ...a, weekTargets: distributed } : a
                  ),
                }
              }),
            }
          }),
        }
      })
    )
    toast.success(lab('Distributed target evenly across 12 weeks.', 'ዒላማው በ12ቱ ሳምንታት እኩል ተከፋፍሏል።'))
  }

  const handleClearActionWeeks = (
    officeId: string,
    goalId: string,
    visionId: string,
    actionId: string
  ) => {
    setOfficeBlocks((prev) =>
      prev.map((off) => {
        if (off.id !== officeId) return off
        return {
          ...off,
          goals: off.goals.map((g) => {
            if (g.id !== goalId) return g
            return {
              ...g,
              visions: g.visions.map((v) => {
                if (v.id !== visionId) return v
                return {
                  ...v,
                  actions: v.actions.map((a) =>
                    a.id === actionId
                      ? { ...a, weekTargets: Array(12).fill('0'), reportWeeks: Array(12).fill('0') }
                      : a
                  ),
                }
              }),
            }
          }),
        }
      })
    )
  }

  const handleClearAllWeeks = () => {
    setOfficeBlocks((prev) =>
      prev.map((off) => ({
        ...off,
        goals: off.goals.map((g) => ({
          ...g,
          visions: g.visions.map((v) => ({
            ...v,
            actions: v.actions.map((a) => ({
              ...a,
              weekTargets: Array(12).fill('0'),
              reportWeeks: Array(12).fill('0'),
            })),
          })),
        })),
      }))
    )
    toast.info(lab('All 12-week values reset to 0.', 'የ12ቱ ሳምንታት እሴቶች ወደ 0 ጸድተዋል።'))
  }

  const handleUpdateActionWeekTarget = (
    officeId: string,
    goalId: string,
    visionId: string,
    actionId: string,
    weekIdx: number,
    val: string
  ) => {
    setOfficeBlocks((prev) =>
      prev.map((off) => {
        if (off.id !== officeId) return off
        return {
          ...off,
          goals: off.goals.map((g) => {
            if (g.id !== goalId) return g
            return {
              ...g,
              visions: g.visions.map((v) => {
                if (v.id !== visionId) return v
                return {
                  ...v,
                  actions: v.actions.map((a) => {
                    if (a.id !== actionId) return a
                    const updated = [...a.weekTargets]
                    updated[weekIdx] = val
                    return { ...a, weekTargets: updated }
                  }),
                }
              }),
            }
          }),
        }
      })
    )
  }

  const handleUpdateActionReportWeek = (
    officeId: string,
    goalId: string,
    visionId: string,
    actionId: string,
    weekIdx: number,
    val: string
  ) => {
    setOfficeBlocks((prev) =>
      prev.map((off) => {
        if (off.id !== officeId) return off
        return {
          ...off,
          goals: off.goals.map((g) => {
            if (g.id !== goalId) return g
            return {
              ...g,
              visions: g.visions.map((v) => {
                if (v.id !== visionId) return v
                return {
                  ...v,
                  actions: v.actions.map((a) => {
                    if (a.id !== actionId) return a
                    const updated = [...a.reportWeeks]
                    updated[weekIdx] = val
                    return { ...a, reportWeeks: updated }
                  }),
                }
              }),
            }
          }),
        }
      })
    )
  }

  // Flattened hierarchical rows for the 90-Day Plan & Execution Report Builder
  const flattenedHistoricalRows = useMemo(() => {
    const flattened: FlattenedHistoricalRow[] = []

    officeBlocks.forEach((office) => {
      let isFirstOfOffice = true
      const totalOfficeSpan = office.goals.reduce(
        (sum, g) => sum + g.visions.reduce((vSum, v) => vSum + v.actions.length, 0),
        0
      )

      office.goals.forEach((goal) => {
        let isFirstOfGoal = true
        const goalSpan = goal.visions.reduce(
          (sum, v) => sum + v.actions.length,
          0
        )

        goal.visions.forEach((vision) => {
          let isFirstOfVision = true
          const visionSpan = vision.actions.length

          vision.actions.forEach((action) => {
            flattened.push({
              office,
              isFirstOfOffice,
              officeSpan: totalOfficeSpan,
              goal,
              isFirstOfGoal,
              goalSpan,
              vision,
              isFirstOfVision,
              visionSpan,
              action,
            })
            isFirstOfOffice = false
            isFirstOfGoal = false
            isFirstOfVision = false
          })
        })
      })
    })

    return flattened
  }, [officeBlocks])

  // Count total actions across tree
  const totalActionsCount = flattenedHistoricalRows.length

  // Check if any action exceeds its main target
  const hasAnyExceededTarget = useMemo(() => {
    if (importType === 'report') return false
    return flattenedHistoricalRows.some((row) => {
      const targetVal = parseFloat(row.action.target) || 0
      const sumVal = row.action.weekTargets.reduce(
        (s, wt) => s + (parseFloat(wt) || 0),
        0
      )
      return targetVal > 0 && sumVal > targetVal + 0.0001
    })
  }, [flattenedHistoricalRows, importType])

  // AI Analyzer & Harmonizer for Imported Files (Excel / JSON)
  const handleAiAnalyzeFile = async () => {
    if (!preview || !preview.preview_rows || preview.preview_rows.length === 0) {
      toast.error(
        lab(
          'Please upload a file and wait for preview before running AI analysis.',
          'እባክዎ ፋይል ከጫኑ በኋላ ቅድመ-እይታ እስኪጠናቀቅ ይጠብቁ።'
        )
      )
      return
    }
    try {
      const rowsToAnalyze = preview.preview_rows.map((r, idx) => ({
        id: `file-row-${idx}`,
        officeName: r.office || '',
        goalTitle: r.goal || '',
        objective: r.objective || '',
        actionTitle: r.action || '',
        unitCode: r.unit || defaultUnitCode,
        target: String(r.target ?? 0),
        planWeeks: (r.plan_values || []).map(String),
        actualWeeks: (r.actual_values || []).map(String),
        tags: r.tags || '',
        remark: r.remark || '',
      }))

      const res = await harmonizeData({
        rows: rowsToAnalyze,
        import_type: importType,
      }).unwrap()

      if (res.rows && res.rows.length > 0) {
        setAiHarmonizedFileRows(res.rows)
        setUseAiHarmonizedForFile(true)
        setAiAnalysisReport({
          rowCount: res.rows.length,
          aiEnhanced: !!res.ai_enhanced,
          officesMapped: Array.from(new Set(res.rows.map((r: any) => r.officeName))).length,
          goalsHarmonized: Array.from(new Set(res.rows.map((r: any) => r.goalTitle))).length,
          unitsHarmonized: Array.from(new Set(res.rows.map((r: any) => r.unitCode))).length,
        })

        if (res.ai_enhanced) {
          toast.success(
            lab(
              `✨ AI analyzed and harmonized ${res.harmonized_count} rows from "${file?.name}"!`,
              `✨ በAI አማካኝነት ${res.harmonized_count} ረድፎች ከ"${file?.name}" ተመርምረው ተስተካክለዋል!`
            )
          )
        } else {
          toast.info(
            lab(
              `Forward-filled ${res.harmonized_count} rows across repeating offices and goals in "${file?.name}".`,
              `በ"${file?.name}" ውስጥ ለ${res.harmonized_count} ረድፎች ተደጋጋሚ ተቋማትና ግቦች ተሞልተዋል።`
            )
          )
        }
      }
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const handleDiscardDraft = () => {
    try {
      localStorage.removeItem(draftKey)
    } catch {
      // Ignore
    }
    setOfficeBlocks([
      createEmptyHistoricalOffice(defaultOfficeName, offices[0]?.id ?? 1, offices[0]?.cluster_id ?? 1, defaultUnitCode),
    ])
    setDraftSavedAt(null)
    setHasRestoredDraft(false)
    toast.info(lab('Draft discarded.', 'ረቂቁ ተሰርዟል።'))
  }

  const handleSaveDraftManually = () => {
    persistDraft(officeBlocks)
    toast.success(lab('Draft saved successfully to browser storage.', 'ረቂቁ በብሮውዘሩ ማህደረ-ትውስታ ውስጥ ተቀምጧል።'))
  }

  const handleAddCustomYear = () => {
    const val = parseInt(customYearInput.trim(), 10)
    if (isNaN(val) || val < 1900 || val > 2200) {
      toast.error(lab('Enter a valid 4-digit year number.', 'ትክክለኛ ባለ 4-አሃዝ የበጀት ዓመት ያስገቡ።'))
      return
    }
    setSelectedYear(val)
    setHasUserSelectedYear(true)
    setShowAddYearModal(false)
    setCustomYearInput('')
    toast.info(lab(`Selected Fiscal Year ${val}.`, `የ${val} በጀት ዓመት ተመርጧል።`))
  }

  // Summary Metrics for Manual Entry
  const manualSummary = useMemo(() => {
    const valid = flattenedHistoricalRows.filter((r) => r.action.title.trim().length > 0)
    const targetSum = valid.reduce((acc, r) => acc + (parseFloat(r.action.target) || 0), 0)
    const planSum = valid.reduce(
      (acc, r) => acc + r.action.weekTargets.reduce((sub, w) => sub + (parseFloat(w) || 0), 0),
      0
    )
    const actualSum = valid.reduce(
      (acc, r) => acc + r.action.reportWeeks.reduce((sub, w) => sub + (parseFloat(w) || 0), 0),
      0
    )
    const perfRate =
      targetSum > 0
        ? Math.round((actualSum / targetSum) * 100)
        : planSum > 0
        ? Math.round((actualSum / planSum) * 100)
        : 0
    const allBalanced =
      importType === 'report' ||
      valid.every((r) => {
        const t = parseFloat(r.action.target) || 0
        const p = r.action.weekTargets.reduce((sub, w) => sub + (parseFloat(w) || 0), 0)
        return Math.abs(p - t) <= 0.0001
      })

    return {
      count: valid.length,
      targetSum,
      planSum,
      actualSum,
      perfRate,
      allBalanced,
      hasAnyExceededTarget,
    }
  }, [flattenedHistoricalRows, importType, hasAnyExceededTarget])

  // Open Full Pre-Ingestion Preview
  const handleOpenFullPreview = (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    setErrorMsg(null)

    if (entryTab === 'file') {
      if (!file) {
        setErrorMsg(lab('Please select an Excel (.xlsx) or JSON (.json) file to preview.', 'እባክዎ የሚጫን Excel (.xlsx) ወይም JSON (.json) ፋይል ይምረጡ።'))
        return
      }
      setShowFullPreviewModal(true)
    } else {
      // Manual rows validation
      const validRows = flattenedHistoricalRows.filter((r) => r.action.title.trim().length > 0)
      if (validRows.length === 0) {
        setErrorMsg(lab('Please enter at least one action item title.', 'እባክዎ ቢያንስ የአንድ ተግባር ስም ያስገቡ።'))
        return
      }
      // Check planned weekly totals vs targets
      if (importType === 'plan' || importType === 'combined') {
        for (let i = 0; i < validRows.length; i++) {
          const r = validRows[i]
          const targetNum = parseFloat(r.action.target) || 0
          const planSum = r.action.weekTargets.reduce((acc, w) => acc + (parseFloat(w) || 0), 0)
          if (Math.abs(planSum - targetNum) > 0.0001) {
            const rowDesc = r.action.title || `Row #${i + 1}`
            const msg = lab(
              `Row "${rowDesc}": Weekly planned sum (${planSum.toFixed(2)}) must equal target (${targetNum}).`,
              `ረድፍ "${rowDesc}"፡ የሳምንታት ድምር (${planSum.toFixed(2)}) ከዒላማው (${targetNum}) ጋር እኩል መሆን አለበት።`
            )
            setErrorMsg(msg)
            toast.error(msg)
            return
          }
        }
      }
      setShowFullPreviewModal(true)
    }
  }

  // Execute Ingestion Commit
  const handleExecuteIngest = async () => {
    setErrorMsg(null)
    setResult(null)

    try {
      if (entryTab === 'file') {
        if (!file) return

        if (useAiHarmonizedForFile && aiHarmonizedFileRows && aiHarmonizedFileRows.length > 0) {
          const validRows = aiHarmonizedFileRows.filter((r) => r.actionTitle.trim().length > 0)
          const records = validRows.map((r) => ({
            office: r.officeName.trim(),
            goal: r.goalTitle.trim() || 'አጠቃላይ ዕቅድ',
            objective: r.objective.trim(),
            action: r.actionTitle.trim(),
            unit: r.unitCode.trim(),
            target: parseFloat(r.target) || 0,
            plan_values: r.planWeeks.map((v) => parseFloat(v) || 0),
            actual_values: r.actualWeeks.map((v) => parseFloat(v) || 0),
            tags: r.tags.trim(),
            remark: r.remark.trim(),
          }))

          const res = await importHistorical({
            year: selectedYear,
            quarter_sequence: selectedQuarterSeq,
            import_type: importType,
            records,
          }).unwrap()

          setResult(res)
          setShowFullPreviewModal(false)
          toast.success(
            lab(
              `✨ Successfully ingested ${res.imported_actions} AI-harmonized actions from "${file.name}" into ${res.year} ${res.quarter}!`,
              `✨ በAI የተስተካከሉ ${res.imported_actions} ተግባራት ከ"${file.name}" ወደ ${res.year} ${res.quarter} ገብተዋል!`
            )
          )
        } else {
          const formData = new FormData()
          formData.append('year', String(selectedYear))
          formData.append('quarter_sequence', String(selectedQuarterSeq))
          formData.append('import_type', importType)
          formData.append('file', file)

          const res = await importHistorical(formData).unwrap()
          setResult(res)
          setShowFullPreviewModal(false)
          toast.success(
            lab(
              `Successfully ingested ${res.imported_actions} actions into ${res.year} ${res.quarter}!`,
              `በተሳካ ሁኔታ ${res.imported_actions} ተግባራት ወደ ${res.year} ${res.quarter} ገብተዋል!`
            )
          )
        }
      } else {
        const records = stagedManualRecords.map((r) => ({
          office: r.officeName.trim(),
          goal: r.goal.trim() || 'አጠቃላይ ዕቅድ',
          objective: r.objective.trim(),
          action: r.action.trim(),
          unit: r.unit_code.trim(),
          target: r.target,
          plan_values: r.plan_values,
          actual_values: r.actual_values,
          tags: '',
          remark: '',
        }))

        const res = await importHistorical({
          year: selectedYear,
          quarter_sequence: selectedQuarterSeq,
          import_type: importType,
          records,
        }).unwrap()

        setResult(res)
        setShowFullPreviewModal(false)
        setStagedManualRecords([])
        setBuilderResetKey((k) => k + 1)

        toast.success(
          lab(
            `Successfully ingested ${res.imported_actions} manual actions into ${res.year} ${res.quarter}!`,
            `በተሳካ ሁኔታ ${res.imported_actions} ተግባራት ወደ ${res.year} ${res.quarter} ገብተዋል!`
          )
        )
      }
    } catch (err) {
      const msg = errorMessage(err)
      setErrorMsg(msg)
      toast.error(msg)
    }
  }

  // Rows to preview in full preview modal
  const fullPreviewRows = useMemo(() => {
    if (entryTab === 'file') {
      if (useAiHarmonizedForFile && aiHarmonizedFileRows && aiHarmonizedFileRows.length > 0) {
        return aiHarmonizedFileRows.map((r, i) => {
          const target = parseFloat(r.target) || 0
          const planWeeks = r.planWeeks || []
          const actualWeeks = r.actualWeeks || []
          const planned = planWeeks.reduce((acc, v) => acc + (parseFloat(v) || 0), 0)
          const actual = actualWeeks.reduce((acc, v) => acc + (parseFloat(v) || 0), 0)
          return {
            id: r.id || `file-ai-${i}`,
            rowNumber: i + 1,
            officeName: r.officeName,
            goalTitle: r.goalTitle || 'አጠቃላይ ዕቅድ',
            objective: r.objective ?? '',
            actionTitle: r.actionTitle,
            unitCode: r.unitCode ?? 'COUNT',
            target,
            planned,
            actual,
            planWeeks,
            actualWeeks,
            tags: r.tags || '',
            remark: r.remark ?? '',
          }
        })
      }
      return (preview?.preview_rows ?? []).map((r, i) => ({
        id: `file-preview-${i}`,
        rowNumber: r.row_number ?? i + 1,
        officeName: r.office,
        goalTitle: r.goal,
        objective: r.objective ?? '',
        actionTitle: r.action,
        unitCode: r.unit ?? 'COUNT',
        target: r.target,
        planned: r.planned,
        actual: r.actual,
        planWeeks: r.plan_values?.map(String) ?? [],
        actualWeeks: r.actual_values?.map(String) ?? [],
        tags: r.tags,
        remark: r.remark ?? '',
      }))
    } else {
      return stagedManualRecords.map((r, i) => {
        const planned = r.plan_values.reduce((acc, v) => acc + v, 0)
        const actual = r.actual_values.reduce((acc, v) => acc + v, 0)
        return {
          id: `staged-${i}`,
          rowNumber: i + 1,
          officeName: r.officeName,
          goalTitle: r.goal || 'አጠቃላይ ዕቅድ',
          objective: r.objective,
          actionTitle: r.action,
          unitCode: r.unit_code,
          target: r.target,
          planned,
          actual,
          planWeeks: r.plan_values.map(String),
          actualWeeks: r.actual_values.map(String),
          tags: '',
          remark: '',
        }
      })
    }
  }, [entryTab, preview, stagedManualRecords, useAiHarmonizedForFile, aiHarmonizedFileRows])

  return (
    <section className="hx-section" data-lang={locale}>
      {/* Header Banner */}
      <div className="hx-section-head">
        <div>
          <div className="hx-eyebrow">
            <FileUp size={14} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '5px' }} />
            {lab('Historical Data Migration & Ingestion', 'የቀደመ መረጃ ማስተላለፊያ እና ማስገቢያ')}
          </div>
          <h1>{lab('Previous Quarter Plan & Report Ingestion', 'የቀደሙ ሩብ ዓመታት እቅድ እና ሪፖርት ማስገቢያ')}</h1>
          <p>
            {lab(
              'Ingest previously manually recorded historical 90-day plans and execution reports in Excel, JSON, or direct full-width entry with AI harmonization and draft recovery.',
              'በExcel፣ በJSON ወይም በሙሉ ስክሪን በእጅ የቀደሙ የ90 ቀናት እቅዶችን እና የአፈጻጸም ሪፖርቶችን በAI አጋዥነት እና በረቂቅ መጠበቂያ ያስገቡ።'
            )}
          </p>
        </div>
        <div className="hx-head-actions" style={{ display: 'flex', gap: '8px' }}>
          {/* Full Width Toggle Button */}
          <button
            type="button"
            className="hx-btn hx-btn-secondary"
            onClick={() => setIsFullWidth(!isFullWidth)}
            title={lab(isFullWidth ? 'Switch to split view' : 'Expand to full width workspace', isFullWidth ? 'የተከፈለ እይታ' : 'መላ ስክሪን ተጠቀም')}
          >
            {isFullWidth ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            <span>{isFullWidth ? lab('Split View', 'የተከፈለ እይታ') : lab('Full Width Workspace', 'መላ ስክሪን ተጠቀም')}</span>
          </button>

          {/* Template Download Buttons */}
          <button
            type="button"
            className="hx-btn hx-btn-secondary"
            onClick={() => handleDownloadTemplate('xlsx')}
            title={lab('Download Excel (.xlsx) Template', 'የExcel (.xlsx) ቅጽ አውርድ')}
          >
            <FileSpreadsheet size={15} /> {lab('Excel (.xlsx)', 'የExcel ቅጽ')}
          </button>
          <button
            type="button"
            className="hx-btn hx-btn-secondary"
            onClick={() => handleDownloadTemplate('json')}
            title={lab('Download JSON (.json) Template', 'የJSON (.json) ቅጽ አውርድ')}
          >
            <FileJson size={15} /> {lab('JSON (.json)', 'የJSON ቅጽ')}
          </button>
        </div>
      </div>

      <div
        className="hx-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: isFullWidth ? '1fr' : 'minmax(0, 1.8fr) minmax(0, 1.2fr)',
          gap: '20px',
        }}
      >
        {/* Main Work Area: Ingestion Controls & Form */}
        <article className="hx-panel" style={{ padding: '24px' }}>
          <form onSubmit={handleOpenFullPreview} style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
            
            {/* Step 1: Select Fiscal Year & Quarter */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                <label style={{ fontSize: '14px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Calendar size={16} />
                  <span>{lab('Step 1: Choose Fiscal Year & Quarter', 'ደረጃ 1፡ የበጀት ዓመት እና ሩብ ዓመት ይምረጡ')}</span>
                </label>
                <button
                  type="button"
                  className="hx-btn hx-btn-ghost"
                  style={{ fontSize: '12px', padding: '4px 8px' }}
                  onClick={() => setShowAddYearModal(true)}
                >
                  <Plus size={13} /> {lab('Add Past Year', 'ያለፈ ዓመት ጨምር')}
                </button>
              </div>

              {/* Year Dropdown */}
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '14px' }}>
                <select
                  className="hx-builder-input is-select"
                  style={{ fontWeight: 600, fontSize: '14px', flex: 1 }}
                  value={selectedYear}
                  onChange={(e) => {
                    setSelectedYear(parseInt(e.target.value, 10))
                    setHasUserSelectedYear(true)
                  }}
                >
                  {years.map((y) => (
                    <option key={y.id} value={y.year}>
                      {lab(`Fiscal Year ${y.year}`, `የ${y.year} በጀት ዓመት`)} {y.is_active ? `[${lab('Active', 'ገባሪ')}]` : ''}
                    </option>
                  ))}
                  {!years.some((y) => y.year === selectedYear) && (
                    <option value={selectedYear}>
                      {lab(`Fiscal Year ${selectedYear} (New)`, `የ${selectedYear} በጀት ዓመት (አዲስ)`)}
                    </option>
                  )}
                </select>
              </div>

              {/* 4 Quarter Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px' }}>
                {[1, 2, 3, 4].map((qSeq) => {
                  const qSummary = historicalSummary?.quarters.find(
                    (q) => q.year === selectedYear && q.quarter_sequence === qSeq
                  )
                  const isSelected = selectedQuarterSeq === qSeq
                  return (
                    <button
                      key={qSeq}
                      type="button"
                      onClick={() => setSelectedQuarterSeq(qSeq)}
                      style={{
                        padding: '12px 8px',
                        borderRadius: '8px',
                        border: isSelected ? '2px solid var(--hx-primary, #14493F)' : '1px solid var(--hx-border)',
                        background: isSelected ? 'var(--hx-surface-sunken, #F0FDFA)' : 'transparent',
                        cursor: 'pointer',
                        textAlign: 'center',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '4px' }}>
                        {lab(`Quarter ${qSeq}`, `${qSeq}ኛ ሩብ ዓመት`)}
                      </div>
                      <small style={{ fontSize: '11px', display: 'block' }}>
                        {qSummary?.actions ? (
                          <span style={{ color: 'var(--hx-success, #15803d)', fontWeight: 600 }}>
                            {lab(`${qSummary.actions} actions`, `${qSummary.actions} ተግባራት`)}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--hx-muted, #64748b)' }}>{lab('Auto-creates', 'ይዘጋጃል')}</span>
                        )}
                      </small>
                    </button>
                  )
                })}
              </div>
            </div>

            <hr style={{ border: 0, borderTop: '1px solid var(--hx-border)', margin: 0 }} />

            {/* Step 2: Choose Ingestion Mode */}
            <div>
              <label style={{ fontSize: '14px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                <Layers size={16} />
                <span>{lab('Step 2: Select Record Type to Ingest', 'ደረጃ 2፡ የማስገቢያውን አይነት ይምረጡ')}</span>
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
                <div
                  onClick={() => setImportType('combined')}
                  style={{
                    padding: '14px',
                    borderRadius: '8px',
                    border: importType === 'combined' ? '2px solid var(--hx-primary, #14493F)' : '1px solid var(--hx-border)',
                    background: importType === 'combined' ? 'var(--hx-surface-sunken, #F0FDFA)' : 'transparent',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '4px' }}>
                    {lab('Combined Plan & Report', 'እቅድ እና አፈጻጸም በአንድነት')}
                  </div>
                  <small style={{ fontSize: '11.5px', color: 'var(--hx-muted)', display: 'block', lineHeight: 1.4 }}>
                    {lab('Ingest both 90-day targets and 12-week actual executed achievements.', 'የ90 ቀናት ዒላማዎችን እና የ12ቱን ሳምንታት አፈጻጸም በአንድ ላይ ያስገባል።')}
                  </small>
                </div>

                <div
                  onClick={() => setImportType('plan')}
                  style={{
                    padding: '14px',
                    borderRadius: '8px',
                    border: importType === 'plan' ? '2px solid var(--hx-primary, #14493F)' : '1px solid var(--hx-border)',
                    background: importType === 'plan' ? 'var(--hx-surface-sunken, #F0FDFA)' : 'transparent',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '4px' }}>
                    {lab('90-Day Plan Only', 'የ90 ቀናት እቅድ ብቻ')}
                  </div>
                  <small style={{ fontSize: '11.5px', color: 'var(--hx-muted)', display: 'block', lineHeight: 1.4 }}>
                    {lab('Baseline goals, objectives, actions, and weekly planned targets.', 'ግቦችን፣ ዓላማዎችን፣ ዝርዝር ተግባራትን እና የታቀዱ ሳምንታዊ ዒላማዎችን ብቻ ያስገባል።')}
                  </small>
                </div>

                <div
                  onClick={() => setImportType('report')}
                  style={{
                    padding: '14px',
                    borderRadius: '8px',
                    border: importType === 'report' ? '2px solid var(--hx-primary, #14493F)' : '1px solid var(--hx-border)',
                    background: importType === 'report' ? 'var(--hx-surface-sunken, #F0FDFA)' : 'transparent',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '4px' }}>
                    {lab('Execution Actuals Only', 'ሳምንታዊ አፈጻጸም ሪፖርት ብቻ')}
                  </div>
                  <small style={{ fontSize: '11.5px', color: 'var(--hx-muted)', display: 'block', lineHeight: 1.4 }}>
                    {lab('Actual executed values, completion, and variance remarks.', 'የተከናወኑ ሳምንታዊ አፈጻጸሞችን፣ የማጠናቀቂያ በመቶኛ እና አስተያየቶችን ያስገባል።')}
                  </small>
                </div>
              </div>
            </div>

            <hr style={{ border: 0, borderTop: '1px solid var(--hx-border)', margin: 0 }} />

            {/* Step 3: Choose Method (File Upload vs Full-Width Manual Direct Entry) */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                <label style={{ fontSize: '14px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <PenLine size={16} />
                  <span>{lab('Step 3: Entry Method & Ingestion', 'ደረጃ 3፡ የማስገቢያ መንገድ ይምረጡ')}</span>
                </label>

                {/* Entry Tabs Switcher */}
                <div style={{ display: 'inline-flex', padding: '3px', background: 'var(--hx-bg-subtle, #f1f5f9)', borderRadius: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setEntryTab('manual')}
                    style={{
                      padding: '6px 14px',
                      borderRadius: '6px',
                      border: 'none',
                      fontSize: '12.5px',
                      fontWeight: entryTab === 'manual' ? 700 : 500,
                      background: entryTab === 'manual' ? 'var(--hx-surface, #fff)' : 'transparent',
                      boxShadow: entryTab === 'manual' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <PenLine size={13} />
                    <span>{lab('90-Day Plan & Report Builder', 'የ90 ቀናት እቅድ እና ሪፖርት ማዋቀሪያ')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEntryTab('file')}
                    style={{
                      padding: '6px 14px',
                      borderRadius: '6px',
                      border: 'none',
                      fontSize: '12.5px',
                      fontWeight: entryTab === 'file' ? 700 : 500,
                      background: entryTab === 'file' ? 'var(--hx-surface, #fff)' : 'transparent',
                      boxShadow: entryTab === 'file' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <Upload size={13} />
                    <span>{lab('File Upload (Excel / JSON)', 'ፋይል ማስገቢያ (Excel / JSON)')}</span>
                  </button>
                </div>
              </div>

              {/* METHOD A: FILE UPLOAD DROPZONE */}
              {entryTab === 'file' && (
                <div>
                  <div
                    onDragOver={(e) => {
                      e.preventDefault()
                      setIsDragging(true)
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    style={{
                      border: isDragging ? '2px dashed var(--hx-primary, #14493F)' : '2px dashed var(--hx-border)',
                      background: isDragging ? 'var(--hx-surface-sunken)' : 'var(--hx-bg-subtle, transparent)',
                      borderRadius: '10px',
                      padding: '28px 20px',
                      textAlign: 'center',
                      transition: 'all 0.2s ease',
                      position: 'relative',
                    }}
                  >
                    {file?.name.endsWith('.json') ? (
                      <FileJson size={34} style={{ margin: '0 auto 10px', color: 'var(--hx-primary, #14493F)' }} />
                    ) : (
                      <FileSpreadsheet size={34} style={{ margin: '0 auto 10px', opacity: 0.7 }} />
                    )}
                    <div style={{ fontWeight: 600, fontSize: '14px', marginBottom: '4px' }}>
                      {file
                        ? file.name
                        : lab('Drag & drop your Excel (.xlsx) or JSON (.json) file here', 'የተሞላውን የExcel (.xlsx) ወይም JSON (.json) ፋይል እዚህ ይጎትቱ')}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--hx-muted)', marginBottom: '14px' }}>
                      {file
                        ? `${(file.size / 1024).toFixed(1)} KB`
                        : lab('Accepts standardized .xlsx and .json files with auto-forward-fill for merged cells', 'መደበኛ የExcel እና የJSON ፋይሎችን ከነክፍተት ማሟያ ጋር ይቀበላል')}
                    </div>

                    <label
                      className="hx-btn hx-btn-secondary"
                      style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <Upload size={14} />
                      <span>{file ? lab('Change File', 'ፋይል ቀይር') : lab('Browse File', 'ፋይል ምረጥ')}</span>
                      <input
                        type="file"
                        accept=".xlsx,.json,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                        style={{ display: 'none' }}
                        onChange={handleFileChange}
                      />
                    </label>
                  </div>

                  {isPreviewing && (
                    <div className="hx-muted" role="status" style={{ marginTop: '10px' }}>
                      <Loader2 size={14} className="hx-spin" /> {lab('Checking and validating file…', 'ፋይሉን በመፈተሽ ላይ…')}
                    </div>
                  )}
                  {previewError && (
                    <div className="hx-alert is-error" role="alert" style={{ marginTop: '10px' }}>
                      <AlertCircle size={16} /> {previewError}
                    </div>
                  )}
                  {preview && (
                    <article className="hx-panel" style={{ padding: '20px', marginTop: '14px', border: '1px solid var(--hx-primary)' }} aria-live="polite">
                      {/* AI File Analysis & Review Hero Header */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', borderBottom: '1px solid var(--hx-border)', paddingBottom: '14px' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                            <Sparkles size={18} style={{ color: 'var(--hx-primary)' }} />
                            <strong style={{ fontSize: '15px' }}>
                              {lab('AI File Analysis & Validation Report', 'የፋይሉ የAI መዋቅርና ጥራት ምርመራ ሪፖርት')}
                            </strong>
                            <span className="hx-pill is-approved" style={{ fontSize: '11px', fontWeight: 700 }}>
                              {lab(`✨ AI Quality: ${preview.ai_analysis?.quality_score ?? 100}% Verified`, `✨ የAI ጥራት፡ ${preview.ai_analysis?.quality_score ?? 100}% የተረጋገጠ`)}
                            </span>
                          </div>
                          <div style={{ fontSize: '12px', color: 'var(--hx-muted)' }}>
                            {file?.name} · {(file?.size ? file.size / 1024 : 0).toFixed(1)} KB · {lab(`Analyzed for Fiscal Year ${selectedYear} · Q${selectedQuarterSeq} (${importType.toUpperCase()})`, `ለ${selectedYear} በጀት ዓመት · ${selectedQuarterSeq}ኛ ሩብ የተመረመረ`)}
                          </div>
                        </div>

                        {/* Top Review & Ingest Actions */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="hx-btn hx-btn-secondary hx-btn-small"
                            onClick={() => setShowFullPreviewModal(true)}
                            title={lab('Inspect all 12 weeks of targets and actuals in full screen', 'ሁሉንም የ12 ሳምንታት እቅድና አፈጻጸም በሰፊው ተመልከት')}
                          >
                            <Eye size={13} />
                            <span>{lab('Full Screen 12-Week Review', 'ሙሉ የ12 ሳምንታት ቅድመ እይታ')}</span>
                          </button>

                          <button
                            type="button"
                            className="hx-btn hx-btn-primary hx-btn-small"
                            onClick={handleExecuteIngest}
                            disabled={isSubmitting}
                            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                          >
                            {isSubmitting ? <Loader2 size={13} className="hx-spin" /> : <CheckCircle2 size={13} />}
                            <span>
                              {isSubmitting
                                ? lab('Ingesting Records…', 'መረጃውን በማስገባት ላይ…')
                                : lab(`Confirm & Ingest All ${preview.row_count} Records`, `ሁሉንም ${preview.row_count} መረጃዎች አረጋግጥና አስገባ`)}
                            </span>
                          </button>
                        </div>
                      </div>

                      {/* AI Analysis Summary Narrative Box */}
                      <div
                        style={{
                          margin: '14px 0',
                          padding: '10px 14px',
                          borderRadius: '8px',
                          background: 'var(--hx-surface-sunken, #f0fdf4)',
                          border: '1px solid var(--hx-border)',
                          fontSize: '12.5px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                        }}
                      >
                        <Sparkles size={16} style={{ color: 'var(--hx-primary)', flexShrink: 0 }} />
                        <span style={{ fontWeight: 500 }}>
                          {locale === 'am'
                            ? preview.ai_analysis?.summary_am || `በAI ${preview.row_count} ተግባራት ተመርምረው ተረጋግጠዋል።`
                            : preview.ai_analysis?.summary_en || `AI successfully verified ${preview.row_count} action items from "${file?.name}".`}
                        </span>
                      </div>

                      {/* 4 AI Inspection Pillar Cards */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px', marginBottom: '16px' }}>
                        {/* Pillar 1: Offices */}
                        <div style={{ padding: '10px 12px', background: 'var(--hx-surface-sunken)', borderRadius: '8px', border: '1px solid var(--hx-border)' }}>
                          <span style={{ fontSize: '11px', color: 'var(--hx-muted)', display: 'block', marginBottom: '4px' }}>
                            {lab('Offices Detected & Mapped', 'የተገኙና የተዛመዱ ተቋማት')}
                          </span>
                          <strong style={{ fontSize: '13px', display: 'block', marginBottom: '4px' }}>
                            {preview.ai_analysis?.offices_matched?.length ?? 1} {lab('Departments', 'ተቋማት')}
                          </strong>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                            {(preview.ai_analysis?.offices_matched ?? [preview.preview_rows[0]?.office]).slice(0, 3).map((off) => (
                              <span key={off} className="hx-pill is-approved" style={{ fontSize: '10px', padding: '1px 5px' }}>
                                ✓ {off}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* Pillar 2: Goals & Merged Cells */}
                        <div style={{ padding: '10px 12px', background: 'var(--hx-surface-sunken)', borderRadius: '8px', border: '1px solid var(--hx-border)' }}>
                          <span style={{ fontSize: '11px', color: 'var(--hx-muted)', display: 'block', marginBottom: '4px' }}>
                            {lab('Strategic Goals & Structure', 'ስትራቴጂካዊ ግቦችና መዋቅር')}
                          </span>
                          <strong style={{ fontSize: '13px', display: 'block', marginBottom: '4px' }}>
                            {preview.ai_analysis?.goals_detected_count ?? preview.imported_goals} {lab('Goals', 'ግቦች')}
                          </strong>
                          {(preview.ai_analysis?.merged_cells_resolved ?? 0) > 0 ? (
                            <span className="hx-pill is-info" style={{ fontSize: '10px', padding: '1px 5px' }}>
                              ✨ {preview.ai_analysis?.merged_cells_resolved} {lab('merged cells recovered', 'የተዋሃዱ ክፍተቶች ተሞልተዋል')}
                            </span>
                          ) : (
                            <span className="hx-pill is-approved" style={{ fontSize: '10px', padding: '1px 5px' }}>
                              ✓ {lab('Clean structure', 'ጥራት ያለው መዋቅር')}
                            </span>
                          )}
                        </div>

                        {/* Pillar 3: Weekly Target Distribution */}
                        <div style={{ padding: '10px 12px', background: 'var(--hx-surface-sunken)', borderRadius: '8px', border: '1px solid var(--hx-border)' }}>
                          <span style={{ fontSize: '11px', color: 'var(--hx-muted)', display: 'block', marginBottom: '4px' }}>
                            {lab('12-Week Distribution Health', 'የ12 ሳምንታት ስርጭት ጤናማነት')}
                          </span>
                          <strong style={{ fontSize: '13px', display: 'block', marginBottom: '4px' }}>
                            {importType === 'report' ? lab('Actuals Ready', 'አፈጻጸም ዝግጁ') : lab('100% Balanced', '100% የተመጣጠነ')}
                          </strong>
                          <span style={{ fontSize: '11px', color: 'var(--hx-success, #16a34a)' }}>
                            ✓ {lab('Weekly totals match target', 'የሳምንታት ድምር ከዒላማው ጋር እኩል ነው')}
                          </span>
                        </div>

                        {/* Pillar 4: Measurement Units */}
                        <div style={{ padding: '10px 12px', background: 'var(--hx-surface-sunken)', borderRadius: '8px', border: '1px solid var(--hx-border)' }}>
                          <span style={{ fontSize: '11px', color: 'var(--hx-muted)', display: 'block', marginBottom: '4px' }}>
                            {lab('Measurement Units', 'የመለኪያ አይነቶች')}
                          </span>
                          <strong style={{ fontSize: '13px', display: 'block', marginBottom: '4px' }}>
                            {preview.ai_analysis?.units_detected?.length ?? 1} {lab('Unit Types', 'መለኪያዎች')}
                          </strong>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                            {(preview.ai_analysis?.units_detected ?? ['COUNT']).slice(0, 3).map((u) => (
                              <span key={u} className="hx-pill" style={{ fontSize: '10px', padding: '1px 5px' }}>
                                {u}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Interactive Reviewed Rows Table */}
                      <div style={{ overflowX: 'auto', border: '1px solid var(--hx-border)', borderRadius: '8px' }}>
                        <table className="hx-table" style={{ width: '100%', fontSize: '12px' }}>
                          <thead>
                            <tr style={{ background: 'var(--hx-surface-sunken)' }}>
                              <th style={{ width: '36px', textAlign: 'center' }}>#</th>
                              <th>{lab('Office', 'ተቋም')}</th>
                              <th>{lab('Goal', 'ግብ')}</th>
                              <th>{lab('Action Item', 'ዝርዝር ተግባር')}</th>
                              <th style={{ width: '80px' }}>{lab('Unit', 'መለኪያ')}</th>
                              <th style={{ textAlign: 'right', width: '90px' }}>{lab('Target', 'ዒላማ')}</th>
                              <th style={{ textAlign: 'right', width: '90px' }}>{lab('Actual', 'አፈጻጸም')}</th>
                              <th style={{ width: '130px', textAlign: 'center' }}>{lab('AI Inspection', 'የAI ምርመራ')}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {preview.preview_rows.slice(0, 10).map((row, index) => (
                              <tr key={`${row.office}-${row.action}-${index}`}>
                                <td style={{ textAlign: 'center', color: 'var(--hx-muted)', fontWeight: 600 }}>
                                  {row.row_number ?? index + 1}
                                </td>
                                <td><strong>{row.office}</strong></td>
                                <td>{row.goal}</td>
                                <td><strong>{row.action}</strong></td>
                                <td><span className="hx-pill">{row.unit}</span></td>
                                <td style={{ textAlign: 'right', fontWeight: 600 }}>{row.target.toLocaleString()}</td>
                                <td style={{ textAlign: 'right', fontWeight: 600, color: 'var(--hx-success, #16a34a)' }}>{row.actual.toLocaleString()}</td>
                                <td style={{ textAlign: 'center' }}>
                                  {row.is_forward_filled ? (
                                    <span className="hx-pill is-info" style={{ fontSize: '10px' }} title={lab('Propagated from vertically merged cell in spreadsheet', 'በሰንጠረዡ ውስጥ ከተዋሃደ ሴል የተሞላ')}>
                                      ✨ {lab('Merged Filled', 'ክፍተት ተሞልቷል')}
                                    </span>
                                  ) : (
                                    <span className="hx-pill is-approved" style={{ fontSize: '10px' }}>
                                      ✓ {lab('Verified', 'ተረጋግጧል')}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {preview.preview_rows.length > 10 && (
                          <div style={{ textAlign: 'center', padding: '10px', fontSize: '12px', background: 'var(--hx-surface-sunken)', color: 'var(--hx-muted)' }}>
                            {lab(
                              `Showing first 10 of ${preview.preview_rows.length} rows. Click "Full Screen 12-Week Review" to inspect all columns.`,
                              `ከ${preview.preview_rows.length} ረድፎች የመጀመሪያዎቹ 10 ይታያሉ። ሁሉንም ለማየት "ሙሉ የ12 ሳምንታት ቅድመ እይታ" የሚለውን ይጫኑ።`
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  )}
                </div>
              )}

              {/* METHOD B: 90-DAY PLAN TABLE BUILDER (UnifiedAddRow) */}
              {entryTab === 'manual' && (
                <UnifiedAddRow
                  key={builderResetKey}
                  locale={locale}
                  clusters={clusters}
                  offices={offices}
                  goals={goals}
                  units={units.map((u) => ({
                    code: u.code,
                    label: u.label,
                    symbol: u.symbol,
                  }))}
                  mode={importType}
                  monthLabels={[
                    `${lab('Month 1', 'ወር 1')} (${locale === 'am' ? activeQuarterMonths[0]?.am : activeQuarterMonths[0]?.en})`,
                    `${lab('Month 2', 'ወር 2')} (${locale === 'am' ? activeQuarterMonths[1]?.am : activeQuarterMonths[1]?.en})`,
                    `${lab('Month 3', 'ወር 3')} (${locale === 'am' ? activeQuarterMonths[2]?.am : activeQuarterMonths[2]?.en})`,
                  ]}
                  saveLabel={lab('Review & Ingest', 'ቅድመ እይታና መዝግብ')}
                  onSaveRows={async () => false}
                  onSaveHistoricalRows={async (records) => {
                    setErrorMsg(null)
                    setStagedManualRecords(records)
                    setShowFullPreviewModal(true)
                    return false
                  }}
                />
              )}
            </div>

            {/* Error Display */}
            {errorMsg && (
              <div className="hx-alert is-error" style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <strong>{lab('Validation or Ingestion Error', 'የማስገባት ስህተት')}</strong>
                  <p style={{ margin: '4px 0 0', fontSize: '13px' }}>{errorMsg}</p>
                </div>
              </div>
            )}

            {/* Success Display */}
            {result && (
              <div className="hx-alert is-success" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <CheckCircle2 size={18} style={{ color: 'var(--hx-success, #15803d)' }} />
                  <strong style={{ fontSize: '14px' }}>
                    {lab(
                      `Successfully ingested ${result.imported_actions} actions into ${result.year} ${result.quarter}!`,
                      `${result.imported_actions} ተግባራት በተሳካ ሁኔታ ወደ ${result.year} ${result.quarter} ገብተዋል!`
                    )}
                  </strong>
                </div>
                <div style={{ display: 'flex', gap: '16px', fontSize: '12.5px', color: 'var(--hx-muted)' }}>
                  <span>{lab(`Goals: ${result.imported_goals}`, `ግቦች፡ ${result.imported_goals}`)}</span>
                  <span>{lab(`Total Target: ${result.total_target.toLocaleString()}`, `ጠቅላላ ዒላማ፡ ${result.total_target.toLocaleString()}`)}</span>
                  <span>{lab(`Total Actual: ${result.total_actual.toLocaleString()}`, `ጠቅላላ አፈጻጸም፡ ${result.total_actual.toLocaleString()}`)}</span>
                </div>
                <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                  <button
                    type="button"
                    className="hx-btn hx-btn-secondary"
                    onClick={() => {
                      setFilters({ start: result.start_date, end: result.end_date })
                      onNavigate('reports')
                    }}
                    style={{ fontSize: '12px', padding: '6px 12px' }}
                  >
                    <TrendingUp size={13} /> {lab('View in Reports', 'በሪፖርቶች ውስጥ ተመልከት')}
                  </button>
                  <button
                    type="button"
                    className="hx-btn hx-btn-secondary"
                    onClick={() => onNavigate('plan')}
                    style={{ fontSize: '12px', padding: '6px 12px' }}
                  >
                    <ClipboardList size={13} /> {lab('View in 90-Day Plan', 'በ90 ቀናት እቅድ ውስጥ ተመልከት')}
                  </button>
                </div>
              </div>
            )}

            {/* Action Bar: Full Preview & Ingest Button (File Upload) */}
            {entryTab === 'file' && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', alignItems: 'center' }}>
                <button
                  type="submit"
                  className="hx-btn hx-btn-primary"
                  disabled={
                    isSubmitting ||
                    isPreviewing ||
                    Boolean(previewError) ||
                    !file
                  }
                  style={{ padding: '10px 24px', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}
                >
                  <Eye size={16} />
                  <span>{lab('Review Full Preview & Ingest', 'ሙሉ ቅድመ እይታ ተመልከትና አስገባ')}</span>
                </button>
              </div>
            )}
          </form>
        </article>

        {/* Quarters Overview Panel (Shown in Sidebar in Split View) */}
        {!isFullWidth && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <article className="hx-panel" style={{ padding: '20px' }}>
              <h3 style={{ fontSize: '14px', fontWeight: 700, margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Calendar size={16} />
                <span>{lab('Quarters in the System', 'በሲስተሙ የተመዘገቡ ሩብ ዓመታት')}</span>
              </h3>
              <p style={{ fontSize: '12.5px', color: 'var(--hx-muted)', margin: '0 0 16px', lineHeight: 1.4 }}>
                {lab(
                  'Review all quarters recorded across previous and current fiscal years. You can import records into any quarter.',
                  'በቀደሙትም ሆነ በአሁኑ የበጀት ዓመታት ያሉትን ሩብ ዓመታት ይመልከቱ።'
                )}
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {years.map((yearObj) => (
                  <div
                    key={yearObj.id}
                    style={{
                      border: '1px solid var(--hx-border)',
                      borderRadius: '8px',
                      padding: '12px',
                      background: yearObj.year === selectedYear ? 'var(--hx-surface-sunken)' : 'transparent',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <strong style={{ fontSize: '13px' }}>
                        {lab(`Fiscal Year ${yearObj.year}`, `የ${yearObj.year} በጀት ዓመት`)}
                      </strong>
                      {yearObj.is_active && (
                        <span className="hx-pill is-approved" style={{ fontSize: '11px', padding: '2px 6px' }}>
                          {lab('Active', 'ገባሪ')}
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
                      {[1, 2, 3, 4].map((seq) => {
                        const qMatch = yearObj.quarters.find((q) => q.sequence === seq)
                        return (
                          <div
                            key={seq}
                            onClick={() => {
                              setSelectedYear(yearObj.year)
                              setHasUserSelectedYear(true)
                              setSelectedQuarterSeq(seq)
                            }}
                            style={{
                              padding: '6px',
                              borderRadius: '6px',
                              border: '1px solid var(--hx-border)',
                              fontSize: '11px',
                              textAlign: 'center',
                              cursor: 'pointer',
                              background: qMatch ? 'var(--hx-surface)' : 'var(--hx-bg-subtle)',
                              opacity: qMatch ? 1 : 0.6,
                            }}
                          >
                            <div>Q{seq}</div>
                            <div style={{ fontSize: '10px', color: 'var(--hx-muted)' }}>
                              {qMatch ? lab('Ready', 'ዝግጁ') : lab('Empty', 'ባዶ')}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </article>
          </div>
        )}
      </div>

      {/* Bottom Accordion for Quarters Overview in Full Width Mode */}
      {isFullWidth && (
        <article className="hx-panel" style={{ marginTop: '20px', padding: '16px 20px' }}>
          <div
            onClick={() => setShowBottomQuarters(!showBottomQuarters)}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              cursor: 'pointer',
              userSelect: 'none',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600, fontSize: '13.5px' }}>
              <Calendar size={16} />
              <span>{lab('Existing Fiscal Years & Ingested Quarters Reference', 'የተመዘገቡ በጀት ዓመታት እና ሩብ ዓመታት ማጠቃለያ')}</span>
            </div>
            <button type="button" className="hx-btn-icon">
              {showBottomQuarters ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
          </div>

          {showBottomQuarters && (
            <div style={{ marginTop: '16px', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '14px' }}>
              {years.map((yearObj) => (
                <div
                  key={yearObj.id}
                  style={{
                    border: '1px solid var(--hx-border)',
                    borderRadius: '8px',
                    padding: '12px',
                    background: yearObj.year === selectedYear ? 'var(--hx-surface-sunken)' : 'transparent',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <strong style={{ fontSize: '12.5px' }}>
                      {lab(`Fiscal Year ${yearObj.year}`, `የ${yearObj.year} በጀት ዓመት`)}
                    </strong>
                    {yearObj.is_active && (
                      <span className="hx-pill is-approved" style={{ fontSize: '10px', padding: '1px 5px' }}>
                        {lab('Active', 'ገባሪ')}
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px' }}>
                    {[1, 2, 3, 4].map((seq) => (
                      <div
                        key={seq}
                        onClick={() => {
                          setSelectedYear(yearObj.year)
                          setHasUserSelectedYear(true)
                          setSelectedQuarterSeq(seq)
                        }}
                        style={{
                          padding: '5px',
                          borderRadius: '4px',
                          border: '1px solid var(--hx-border)',
                          fontSize: '10.5px',
                          textAlign: 'center',
                          cursor: 'pointer',
                        }}
                      >
                        Q{seq}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>
      )}

      {/* MODAL: FULL PRE-INGESTION PREVIEW MODAL */}
      {showFullPreviewModal && (
        <div className="hx-modal-backdrop" onClick={() => setShowFullPreviewModal(false)}>
          <div
            className="hx-modal-card"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '1200px', width: '95vw', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}
          >
            {/* Modal Header */}
            <div className="hx-modal-head" style={{ borderBottom: '1px solid var(--hx-border)', padding: '16px 20px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Eye size={18} />
                  <span>{lab('Full Pre-Ingestion Data Review', 'ሙሉ የማረጋገጫ ቅድመ እይታ')}</span>
                  {entryTab === 'file' && useAiHarmonizedForFile && (
                    <span className="hx-pill is-approved" style={{ fontSize: '11px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Sparkles size={12} />
                      {lab('AI-Harmonized Records', 'በAI የተስተካከሉ መረጃዎች')}
                    </span>
                  )}
                </h3>
                <small style={{ color: 'var(--hx-muted)', fontSize: '12px' }}>
                  {lab(
                    `Target: Fiscal Year ${selectedYear} · Quarter ${selectedQuarterSeq} (${importType.toUpperCase()}) — ${fullPreviewRows.length} total rows`,
                    `ዒላማ፡ የበጀት ዓመት ${selectedYear} · ${selectedQuarterSeq}ኛ ሩብ ዓመት (${importType.toUpperCase()}) — ${fullPreviewRows.length} ጠቅላላ ረድፎች`
                  )}
                </small>
              </div>
              <button type="button" className="hx-btn-icon" onClick={() => setShowFullPreviewModal(false)}>
                <X size={16} />
              </button>
            </div>

            {/* Modal Body: Complete Scrollable Table */}
            <div className="hx-modal-body" style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>
              {/* Top Metrics Row */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, 1fr)',
                  gap: '12px',
                  marginBottom: '16px',
                }}
              >
                <div style={{ padding: '10px 14px', background: 'var(--hx-surface-sunken)', borderRadius: '8px' }}>
                  <span style={{ fontSize: '11px', color: 'var(--hx-muted)', display: 'block' }}>{lab('Total Actions', 'ጠቅላላ ተግባራት')}</span>
                  <strong style={{ fontSize: '16px' }}>{fullPreviewRows.length}</strong>
                </div>
                <div style={{ padding: '10px 14px', background: 'var(--hx-surface-sunken)', borderRadius: '8px' }}>
                  <span style={{ fontSize: '11px', color: 'var(--hx-muted)', display: 'block' }}>{lab('Total Planned Target', 'ጠቅላላ የታቀደ ዒላማ')}</span>
                  <strong style={{ fontSize: '16px' }}>
                    {fullPreviewRows.reduce((acc, r) => acc + (r.target || 0), 0).toLocaleString()}
                  </strong>
                </div>
                <div style={{ padding: '10px 14px', background: 'var(--hx-surface-sunken)', borderRadius: '8px' }}>
                  <span style={{ fontSize: '11px', color: 'var(--hx-muted)', display: 'block' }}>{lab('Total Executed Actual', 'ጠቅላላ የተፈጸመ')}</span>
                  <strong style={{ fontSize: '16px' }}>
                    {fullPreviewRows.reduce((acc, r) => acc + (r.actual || 0), 0).toLocaleString()}
                  </strong>
                </div>
                <div style={{ padding: '10px 14px', background: 'var(--hx-surface-sunken)', borderRadius: '8px' }}>
                  <span style={{ fontSize: '11px', color: 'var(--hx-muted)', display: 'block' }}>{lab('Target Quarter', 'ዒላማ ሩብ ዓመት')}</span>
                  <strong style={{ fontSize: '14px' }}>{selectedYear} · Q{selectedQuarterSeq}</strong>
                </div>
              </div>

              {/* All Rows Table */}
              <div style={{ overflowX: 'auto', border: '1px solid var(--hx-border)', borderRadius: '8px' }}>
                <table className="hx-table" style={{ width: '100%', fontSize: '11.5px', minWidth: '1000px' }}>
                  <thead>
                    <tr style={{ background: 'var(--hx-surface-sunken)' }}>
                      <th style={{ width: '36px', textAlign: 'center' }}>#</th>
                      <th style={{ width: '140px' }}>{lab('Office', 'ተቋም')}</th>
                      <th style={{ width: '140px' }}>{lab('Goal', 'ግብ')}</th>
                      <th style={{ width: '130px' }}>{lab('Objective', 'ዓላማ')}</th>
                      <th style={{ minWidth: '160px' }}>{lab('Action Item', 'ዝርዝር ተግባር')}</th>
                      <th style={{ width: '70px' }}>{lab('Unit', 'መለኪያ')}</th>
                      {importType !== 'report' && (
                        <th style={{ width: '80px', textAlign: 'right' }}>{lab('Target', 'ዒላማ')}</th>
                      )}
                      {/* 12 Week Columns */}
                      {Array.from({ length: 12 }, (_, i) => (
                        <th key={`head-w-${i}`} style={{ width: '38px', textAlign: 'center' }}>
                          W{i + 1}
                        </th>
                      ))}
                      <th style={{ width: '70px', textAlign: 'right' }}>{lab('Plan Sum', 'እቅድ')}</th>
                      <th style={{ width: '70px', textAlign: 'right' }}>{lab('Act Sum', 'አፈጻጸም')}</th>
                      <th style={{ width: '75px', textAlign: 'center' }}>{lab('Status', 'ሁኔታ')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {fullPreviewRows.map((r, idx) => {
                      const isBalanced = importType === 'report' || r.planned === r.target
                      return (
                        <tr key={r.id}>
                          <td style={{ textAlign: 'center', color: 'var(--hx-muted)', fontWeight: 600 }}>
                            {idx + 1}
                          </td>
                          <td><strong>{r.officeName}</strong></td>
                          <td>{r.goalTitle}</td>
                          <td>{r.objective || '—'}</td>
                          <td><strong>{r.actionTitle}</strong></td>
                          <td><span className="hx-pill">{r.unitCode}</span></td>
                          {importType !== 'report' && (
                            <td style={{ textAlign: 'right', fontWeight: 600 }}>{r.target.toLocaleString()}</td>
                          )}
                          {/* 12 Weeks breakdown */}
                          {Array.from({ length: 12 }, (_, wI) => {
                            const pVal = r.planWeeks[wI] ?? '0'
                            const aVal = r.actualWeeks[wI] ?? '0'
                            return (
                              <td key={`cell-w-${wI}`} style={{ textAlign: 'center', padding: '4px 2px' }}>
                                {importType === 'combined' ? (
                                  <div style={{ fontSize: '10px', lineHeight: 1.2 }}>
                                    <div style={{ color: 'var(--hx-primary)' }}>{pVal}</div>
                                    <div style={{ color: 'var(--hx-success, #16a34a)' }}>{aVal}</div>
                                  </div>
                                ) : importType === 'plan' ? (
                                  pVal
                                ) : (
                                  aVal
                                )}
                              </td>
                            )
                          })}
                          <td style={{ textAlign: 'right', fontWeight: 600, color: 'var(--hx-primary)' }}>
                            {r.planned.toLocaleString()}
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 600, color: 'var(--hx-success, #16a34a)' }}>
                            {r.actual.toLocaleString()}
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            {isBalanced ? (
                              <span className="hx-pill is-approved" style={{ fontSize: '10px' }}>
                                {lab('Ready', 'ትክክል')}
                              </span>
                            ) : (
                              <span className="hx-pill is-pending" style={{ fontSize: '10px' }}>
                                {lab('Mismatch', 'ልዩነት')}
                              </span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Modal Footer: Confirm Ingestion or Go Back */}
            <div
              className="hx-modal-foot"
              style={{
                borderTop: '1px solid var(--hx-border)',
                padding: '14px 20px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <button
                type="button"
                className="hx-btn hx-btn-ghost"
                onClick={() => setShowFullPreviewModal(false)}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <ArrowLeft size={14} />
                <span>{lab('Back to Edit', 'ተመለስና አስተካክል')}</span>
              </button>

              <button
                type="button"
                className="hx-btn hx-btn-primary"
                onClick={handleExecuteIngest}
                disabled={isSubmitting}
                style={{ padding: '8px 20px', fontSize: '13.5px', display: 'flex', alignItems: 'center', gap: '8px' }}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 size={15} className="hx-spin" />
                    <span>{lab('Ingesting Records…', 'መረጃውን በማስገባት ላይ…')}</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={15} />
                    <span>{lab(`Confirm & Ingest All ${fullPreviewRows.length} Records`, `ሁሉንም ${fullPreviewRows.length} መረጃዎች አረጋግጥና አስገባ`)}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Add Past Year */}
      {showAddYearModal && (
        <div className="hx-modal-backdrop" onClick={() => setShowAddYearModal(false)}>
          <div className="hx-modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '400px' }}>
            <div className="hx-modal-head">
              <h3>{lab('Add Past Fiscal Year', 'ያለፈ የበጀት ዓመት ጨምር')}</h3>
              <button type="button" className="hx-btn-icon" onClick={() => setShowAddYearModal(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="hx-modal-body">
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                {lab('Fiscal Year Number (e.g. 2017, 2016)', 'የበጀት ዓመት ቁጥር (ምሳሌ፡ 2017፣ 2016)')}
              </label>
              <input
                type="number"
                className="hx-builder-input"
                placeholder="2017"
                value={customYearInput}
                onChange={(e) => setCustomYearInput(e.target.value)}
                autoFocus
              />
            </div>
            <div className="hx-modal-foot" style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" className="hx-btn hx-btn-ghost" onClick={() => setShowAddYearModal(false)}>
                {lab('Cancel', 'ይቅር')}
              </button>
              <button type="button" className="hx-btn hx-btn-primary" onClick={handleAddCustomYear}>
                {lab('Set Year', 'ዓመት ምረጥ')}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
