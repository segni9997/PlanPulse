'use client'

/**
 * The bridge between the Redux store and the screens.
 *
 * Every read comes from an RTK Query hook, every write goes through an RTK
 * Query mutation, and every payload is Zod-validated by the API slice. The
 * components keep talking to `useWorkspace()`, so they stay unaware of the
 * transport — but there is no second, in-memory copy of the data any more.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { toast as sonnerToast } from 'sonner'

import { makeLab, setInterfaceCopy } from '@/i18n'
import { formatCalendarDate } from '@/lib/ethiopian'
import { readPreferences } from '@/lib/preferences'
import { SessionTimeoutModal } from '@/components/session/session-timeout-modal'
import {
  clearDraftsFromStorage,
  errorMessage,
  getSessionMeta,
  loadDraftsFromStorage,
  saveDraftsToStorage,
  setSessionNotice,
  type SessionNoticeType,
  setToken as persistToken,
  zodFailure,
} from '@/api/client'
import {
  hadafApi,
  useBootstrapQuery,
  useCreateActionMutation,
  useCreateClusterMutation,
  useCreateGoalMutation,
  useCreateOfficeMutation,
  useCreateRoleMutation,
  useCreateSubCityMutation,
  useCreateUnitMutation,
  useCreateUserMutation,
  useDecideApprovalMutation,
  useDeleteActionMutation,
  useDeleteClusterMutation,
  useDeleteGoalMutation,
  useDeleteOfficeMutation,
  useDeleteRoleMutation,
  useDeleteSubCityMutation,
  useDeleteUnitMutation,
  useDeleteUserMutation,
  useLazyExportReportQuery,
  useListActionsQuery,
  useListApprovalsQuery,
  useListGoalsQuery,
  useListRolesQuery,
  useListUsersQuery,
  useLoginMutation,
  useLogoutMutation,
  useOverviewQuery,
  useRecordActivityMutation,
  useSaveActualsMutation,
  useSaveAssignmentsMutation,
  useSaveRoleRulesMutation,
  useSubmitWeekMutation,
  useUnlockUserMutation,
  useUpdateActionMutation,
  useUpdateClusterMutation,
  useUpdateGoalMutation,
  useUpdateOfficeMutation,
  useUpdateRoleMutation,
  useUpdateSubCityMutation,
  useUpdateUnitMutation,
  useUpdateUserMutation,
} from '@/api/hadaf-api'
import {
  actionInputSchema,
  actionPatchSchema,
  actualBulkInputSchema,
  assignmentsInputSchema,
  clusterInputSchema,
  goalInputSchema,
  goalPatchSchema,
  loginInputSchema,
  metricInputSchema,
  officeInputSchema,
  roleInputSchema,
  rolePatchSchema,
  roleRulesInputSchema,
  subCityInputSchema,
  userInputSchema,
  userPatchSchema,
  type ActionDraft,
  type ActionPatch,
  type ActionRow,
  type ApprovalItem,
  type ApprovalList,
  type AuditQuery,
  type AuditResponse,
  type Bootstrap,
  type ClusterDraft,
  type GoalDraft,
  type GoalPatch,
  type GoalSummary,
  type MetricDraft,
  type OfficeDraft,
  type OverviewPayload,
  type PermissionResource,
  type RoleDefinition,
  type RoleDraft,
  type RolePatch,
  type RoleRule,
  type SubCityDraft,
  type SubCityInfo,
  type UserDraft,
  type UserPatch,
  type WorkspaceUser,
} from '@/lib/schemas'
import { discardDrafts, restoreDrafts, setCell as setCellAction } from '@/api/slices/draft-slice'
import {
  clearSession,
  setSessionMeta as setSessionMetaAction,
  setToken as setSessionToken,
  setWarningModal,
  touchActivity,
} from '@/api/slices/session-slice'
import { clearToast, notify as notifyAction, patchFilters, resetFilters, type Filters } from '@/api/slices/ui-slice'
import { useAppDispatch, useAppSelector } from '@/api/store'

export type Mode = 'booting' | 'login' | 'live'

export interface PendingCell {
  value?: number
  remark?: string
  planned?: number
}

type AssignmentInput = { role_id: number; office_id: number | null; cluster_ids: number[] }

interface WorkspaceValue {
  mode: Mode
  loading: boolean
  error: string | null
  bootstrap: Bootstrap | null
  rows: ActionRow[]
  visibleRows: ActionRow[]
  approvals: ApprovalItem[]
  overview: OverviewPayload | null
  filters: Filters
  pending: Record<string, PendingCell>
  dirtyCount: number
  saving: boolean
  toast: string
  /** Pending submissions across the whole queue, straight from the server. */
  pendingApprovals: number
  roles: RoleDefinition[]
  /** Containers the caller may see: one for a pinned account, all for a super admin. */
  subcities: SubCityInfo[]
  /** Total people in the tenant; the People table pages the rows themselves. */
  usersTotal: number
  goals: GoalSummary[]
  permissionCatalog: PermissionResource[]
  currentWeek: number
  isSuperAdmin: boolean
  setFilters: (patch: Partial<Filters>) => void
  setCell: (actionId: number, sequence: number, patch: Partial<PendingCell>) => void
  discard: () => void
  save: () => Promise<boolean>
  submitWeek: (officeId: number, sequence: number) => Promise<number>
  decide: (approvalId: number, decision: 'APPROVE' | 'REJECT', note?: string) => Promise<boolean>
    /** Download the quarter report, honouring every active filter. */
    exportReport: (
      format?: 'csv' | 'xlsx' | 'docx' | 'pdf' | 'pptx',
      lang?: string,
      extra?: {
        sections?: string
        level?: 'overall' | 'cluster' | 'office'
        cluster?: number
        office?: number
        workbook?: boolean
        include_ai?: boolean
      },
    ) => Promise<void>
  confirmDelete: (description: string, onConfirm: () => void | Promise<void>) => void
  reload: () => Promise<void>
  signIn: (username: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  createRole: (draft: RoleDraft) => Promise<boolean>
  updateRole: (id: number, patch: RolePatch) => Promise<boolean>
  deleteRole: (id: number) => Promise<boolean>
  createUser: (draft: UserDraft) => Promise<boolean>
  updateUser: (id: number, patch: UserPatch) => Promise<boolean>
  /** Clear a wrong-password lock. Needs ROLE_PERMISSION.UNLOCK. */
  unlockUser: (id: number) => Promise<boolean>
  deleteUser: (id: number) => Promise<boolean>
  saveRoleRules: (roleId: number, rules: RoleRule[]) => Promise<boolean>
  saveUserAssignments: (userId: number, assignments: AssignmentInput[]) => Promise<boolean>
  saveCluster: (draft: (ClusterDraft & { id?: number }) | (Partial<ClusterDraft> & { id: number })) => Promise<boolean>
  removeCluster: (id: number) => Promise<boolean>
  saveSubCity: (draft: (SubCityDraft & { id?: number }) | (Partial<SubCityDraft> & { id: number })) => Promise<boolean>
  removeSubCity: (id: number) => Promise<boolean>
  saveOffice: (draft: (OfficeDraft & { id?: number }) | (Partial<OfficeDraft> & { id: number })) => Promise<boolean>
  createOfficeWithId: (draft: OfficeDraft) => Promise<number | null>
  removeOffice: (id: number, force?: boolean) => Promise<boolean>
  addMetric: (draft: MetricDraft) => Promise<boolean>
  updateMetric: (id: number, patch: Partial<MetricDraft>) => Promise<boolean>
  removeMetric: (id: number) => Promise<boolean>
  addAction: (draft: ActionDraft, onCreated?: (id: number) => void) => Promise<boolean>
  editAction: (id: number, patch: ActionPatch) => Promise<boolean>
  removeAction: (id: number, force?: boolean) => Promise<boolean>
  createGoal: (draft: GoalDraft) => Promise<boolean>
  updateGoal: (id: number, patch: GoalPatch) => Promise<boolean>
  removeGoal: (id: number, force?: boolean) => Promise<boolean>
  renameGoal: (id: number, patch: GoalPatch) => Promise<boolean>
  notify: (message: string) => void
  can: (resource: string, ...actions: string[]) => boolean
  officeById: (id: number) => { id: number; name: string; name_am: string; code: string; cluster_id: number } | undefined
  /** Raw audit reader kept for screens that page through the trail. */
  loadAudit: (params?: AuditQuery) => Promise<AuditResponse>
  /** Paged approvals reader: the queue pages on the server, not in the browser. */
  loadApprovals: (params: ApprovalsQuery) => Promise<ApprovalList>
}

type ApprovalsQuery = {
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL' | 'APPROVED,REJECTED'
  office?: number
  week?: number
  limit?: number
  offset?: number
}

const WorkspaceContext = createContext<WorkspaceValue | null>(null)

/** Toasts fire outside React state, so the saved language is read on demand. */
function labNow() {
  return makeLab(readPreferences().locale)
}

export function matchesSearch(row: ActionRow, needle: string): boolean {
  if (!needle) return true
  // Every stored translation is searchable, so a user can type in their own script.
  const translated = ['action', 'goal', 'office', 'cluster'].flatMap((group) =>
    Object.values(row.translations?.[group] ?? {}).flatMap((fields) => Object.values(fields)),
  )
  return [
    row.action,
    row.action_am,
    row.goal,
    row.goal_am,
    row.office,
    row.office_am,
    row.cluster,
    row.cluster_am,
    row.code,
    row.tags,
    ...translated,
  ]
    .join(' ')
    .toLowerCase()
    .includes(needle.toLowerCase())
}

function download(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch()
  const token = useAppSelector((state) => state.session.token)
  const hydrated = useAppSelector((state) => state.session.hydrated)
  const warningOpen = useAppSelector((state) => state.session.warningModalOpen)
  const warningRemainingSeconds = useAppSelector((state) => state.session.warningRemainingSeconds)
  const sessionExpiresAt = useAppSelector((state) => state.session.sessionExpiresAt)
  const idleTimeoutMinutes = useAppSelector((state) => state.session.idleTimeoutMinutes)
  const filters = useAppSelector((state) => state.ui.filters)
  const toast = useAppSelector((state) => state.ui.toast)
  const toastSeq = useAppSelector((state) => state.ui.toastSeq)
  const pending = useAppSelector((state) => state.draft.cells)
  const dirtyCount = Object.keys(pending).length

  const [isWorkdayExpiring, setIsWorkdayExpiring] = useState(false)
  const lastActiveRef = useRef(Date.now())
  const lastActivitySentRef = useRef(0)
  const expirationStartedRef = useRef(false)
  const draftBackupFailedRef = useRef(false)
  const draftsRestoredForRef = useRef<string | null>(null)
  const draftOwnerRef = useRef<string | null>(null)
  const pendingRef = useRef(pending)
  pendingRef.current = pending

  // Hydrate session metadata on mount
  useEffect(() => {
    const meta = getSessionMeta()
    if (meta) {
      dispatch(
        setSessionMetaAction({
          idleTimeoutMinutes: meta.idleTimeoutMinutes,
          sessionExpiresAt: meta.sessionExpiresAt,
        }),
      )
    }
  }, [dispatch])

  const notify = useCallback(
    (message: string, kind?: 'info' | 'success' | 'error') => {
      if (message) {
        if (kind === 'error' || /fail|error|cannot|unable|የተሳሳተ|አልተቻለም/i.test(message)) {
          sonnerToast.error(message)
        } else if (kind === 'success' || /saved|success|created|updated|approved|ተቀምጧል|ተልኳል|ተሰርዟል|ገብተዋል/i.test(message)) {
          sonnerToast.success(message)
        } else {
          sonnerToast.info(message)
        }
      }
      dispatch(notifyAction(message))
    },
    [dispatch],
  )

  const confirmDelete = useCallback(
    (description: string, onConfirm: () => void | Promise<void>) => {
      sonnerToast(description, {
        description: labNow()('Are you sure? This action cannot be undone.', 'እርግጠኛ ነዎት? ይህ ተግባር መልሶ ሊቀለበስ አይችልም።'),
        action: {
          label: labNow()('Confirm Delete', 'ማጥፋት አረጋግጥ'),
          onClick: () => {
            void onConfirm()
          },
        },
        cancel: {
          label: labNow()('Cancel', 'ሰርዝ'),
          onClick: () => {},
        },
        duration: 9000,
      })
    },
    [],
  )

  /* ---- Reads: one hook per resource, skipped until the role allows it ---- */

  const { data: bootstrap, error: bootstrapError } = useBootstrapQuery(undefined, { skip: !token })
  if (bootstrap?.user.username) draftOwnerRef.current = bootstrap.user.username

  // Publish the interface dictionary before the pages render. Every `lab()`
  // call reads it during render, so a saved label lands in a single pass and
  // a language added later needs no build. `ui` ships with the bootstrap.
  useMemo(() => setInterfaceCopy(bootstrap?.ui), [bootstrap])

  const can = useCallback(
    (resource: string, ...actions: string[]) => {
      const granted = bootstrap?.capabilities?.[resource]
      if (!granted) return false
      return actions.some((action) => Boolean(granted[action]))
    },
    [bootstrap],
  )

  const mayReadPlan = can('PLAN', 'VIEW', 'CREATE', 'UPDATE', 'DELETE')
  const mayReadApprovals = can('APPROVAL', 'VIEW_QUEUE', 'APPROVE', 'REJECT')
  const mayReadReports = can('SUMMARY_REPORT', 'VIEW', 'EXPORT')
  const mayReadAccess = can('ROLE_PERMISSION', 'VIEW', 'UPDATE')
  const mayReadAudit = can('AUDIT_LOG', 'VIEW')

  const { data: planData } = useListActionsQuery(undefined, { skip: !token || !mayReadPlan })
  const { data: goalData } = useListGoalsQuery(undefined, { skip: !token || !mayReadPlan })
  const { data: approvalData } = useListApprovalsQuery(
    { status: 'ALL', limit: 200 },
    { skip: !token || !mayReadApprovals },
  )
  const { data: pendingData } = useListApprovalsQuery(
    { status: 'PENDING', limit: 1 },
    { skip: !token || !mayReadApprovals },
  )
  const { data: overviewData } = useOverviewQuery(undefined, { skip: !token || !mayReadReports })
  const { data: roleData } = useListRolesQuery(undefined, { skip: !token || !mayReadAccess })
  // The People table pages on its own; the shell only needs the total.
  const { data: userData } = useListUsersQuery({ limit: 1 }, { skip: !token || !mayReadAccess })
  const [triggerExport] = useLazyExportReportQuery()

  const rows = useMemo(() => planData?.rows ?? [], [planData])
  const goals = useMemo(() => goalData ?? [], [goalData])
  const approvals = approvalData?.results ?? []
  const overview = overviewData ?? null
  const roles = roleData ?? []
  const subcities = useMemo(() => bootstrap?.subcities ?? [], [bootstrap])
  const usersTotal = userData?.count ?? 0

  /* ---- Writes ----------------------------------------------------------- */

  const [loginMutation] = useLoginMutation()
  const [logoutMutation] = useLogoutMutation()
  const [recordActivityMutation] = useRecordActivityMutation()
  const [saveActuals, saveActualsState] = useSaveActualsMutation()
  const [submitWeekMutation] = useSubmitWeekMutation()
  const [decideMutation] = useDecideApprovalMutation()
  const [saveRoleRulesMutation] = useSaveRoleRulesMutation()
  const [createRoleMutation] = useCreateRoleMutation()
  const [updateRoleMutation] = useUpdateRoleMutation()
  const [deleteRoleMutation] = useDeleteRoleMutation()
  const [createUserMutation] = useCreateUserMutation()
  const [updateUserMutation] = useUpdateUserMutation()
  const [deleteUserMutation] = useDeleteUserMutation()
  const [unlockUserMutation] = useUnlockUserMutation()
  const [saveAssignmentsMutation] = useSaveAssignmentsMutation()
  const [createCluster] = useCreateClusterMutation()
  const [updateCluster] = useUpdateClusterMutation()
  const [deleteCluster] = useDeleteClusterMutation()
  const [createSubCity] = useCreateSubCityMutation()
  const [updateSubCity] = useUpdateSubCityMutation()
  const [deleteSubCity] = useDeleteSubCityMutation()
  const [createOffice] = useCreateOfficeMutation()
  const [updateOffice] = useUpdateOfficeMutation()
  const [deleteOffice] = useDeleteOfficeMutation()
  const [createUnit] = useCreateUnitMutation()
  const [updateUnitMutation] = useUpdateUnitMutation()
  const [deleteUnit] = useDeleteUnitMutation()
  const [createAction] = useCreateActionMutation()
  const [updateAction] = useUpdateActionMutation()
  const [deleteAction] = useDeleteActionMutation()
  const [createGoalMutation] = useCreateGoalMutation()
  const [updateGoal] = useUpdateGoalMutation()
  const [deleteGoalMutation] = useDeleteGoalMutation()

  /* ---- Session ---------------------------------------------------------- */

  const signIn = useCallback(
    async (username: string, password: string) => {
      const parsed = loginInputSchema.safeParse({ username, password })
      if (!parsed.success) throw new Error(zodFailure(parsed.error).message)
      const result = await loginMutation(parsed.data).unwrap()
      expirationStartedRef.current = false
      lastActiveRef.current = Date.now()
      if (draftOwnerRef.current && draftOwnerRef.current !== result.user.username) {
        dispatch(discardDrafts())
      }
      const savedDrafts = loadDraftsFromStorage(result.user.username)
      if (savedDrafts) {
        dispatch(restoreDrafts(savedDrafts))
        clearDraftsFromStorage()
      }
      draftsRestoredForRef.current = result.user.username
      draftOwnerRef.current = result.user.username
      // The API slice already stored the token; mirror it for a reload.
      persistToken(result.token)
      dispatch(setSessionToken(result.token))
      notify(labNow()(`Signed in as ${result.user.name}.`, `እንደ ${result.user.name} ገብተዋል።`))
    },
    [dispatch, loginMutation, notify],
  )

  const expireSession = useCallback(async (type: SessionNoticeType) => {
    if (expirationStartedRef.current) return
    expirationStartedRef.current = true
    const hasDrafts = Object.keys(pendingRef.current).length > 0
    const draftsBackedUp = saveDraftsToStorage(draftOwnerRef.current ?? undefined, pendingRef.current)

    const message = hasDrafts && !draftsBackedUp
      ? 'Your session ended, but unsaved edits could not be backed up. They remain in this tab.'
      : type === 'workday'
      ? 'Your workday session has ended. Sign in again.'
      : type === 'inactivity'
        ? 'Your session expired after inactivity. Sign in again.'
        : 'You have been signed out. Sign in again.'
    const messageAm = hasDrafts && !draftsBackedUp
      ? 'ክፍለ ጊዜዎ አልቋል፤ ያልተቀመጡ ለውጦችን ማስቀመጥ አልተቻለም። በዚህ ታብ ውስጥ ይቀራሉ።'
      : type === 'workday'
      ? 'የስራ ቀን ክፍለ ጊዜዎ አልቋል። እንደገና ይግቡ።'
      : type === 'inactivity'
        ? 'በእንቅስቃሴ ማነስ ምክንያት ክፍለ ጊዜዎ አልቋል። እንደገና ይግቡ።'
        : 'ወጥተዋል። እንደገና ይግቡ።'
    setSessionNotice({
      type,
      message,
      messageAm,
      hasDrafts: hasDrafts && draftsBackedUp,
      timestamp: new Date().toISOString(),
    })
    try {
      await logoutMutation().unwrap()
    } catch (error) {
      console.error('Could not revoke the timed-out server session.', error)
    }
    persistToken(null)
    dispatch(clearSession())
    dispatch(resetFilters())
    dispatch(hadafApi.util.resetApiState())
  }, [dispatch, logoutMutation])

  const signOut = useCallback(async () => {
    try {
      await logoutMutation().unwrap()
    } catch (error) {
      console.error('Could not revoke the server session during sign out.', error)
    }
    persistToken(null)
    setSessionNotice(null)
    clearDraftsFromStorage()
    draftOwnerRef.current = null
    dispatch(clearSession())
    dispatch(discardDrafts())
    dispatch(resetFilters())
    dispatch(hadafApi.util.resetApiState())
  }, [dispatch, logoutMutation])

  const recordActivity = useCallback(
    async () => recordActivityMutation().unwrap(),
    [recordActivityMutation],
  )

  const staySignedIn = useCallback(async () => {
    try {
      await recordActivity()
      lastActiveRef.current = Date.now()
      dispatch(touchActivity())
    } catch (error) {
      notify(errorMessage(error))
    }
  }, [dispatch, notify, recordActivity])

  const timeoutLogOut = useCallback(
    () => expireSession('general'),
    [expireSession],
  )

  useEffect(() => {
    if (!token) return

    const onUserActivity = () => {
      const now = Date.now()
      const idleLimit = idleTimeoutMinutes * 60_000
      if (now - lastActiveRef.current >= idleLimit) {
        void expireSession('inactivity')
        return
      }
      if (now - lastActiveRef.current < 1000) return
      lastActiveRef.current = now
      dispatch(touchActivity())

      if (now - lastActivitySentRef.current >= 30_000) {
        lastActivitySentRef.current = now
        void recordActivity().catch((error) => {
          if ((error as { status?: number }).status !== 401) notify(errorMessage(error))
        })
      }
    }
    const events = ['click', 'mousedown', 'keydown', 'touchstart', 'scroll', 'input', 'change']
    for (const event of events) window.addEventListener(event, onUserActivity, { passive: true })
    return () => {
      for (const event of events) window.removeEventListener(event, onUserActivity)
    }
  }, [dispatch, expireSession, idleTimeoutMinutes, notify, recordActivity, token])

  useEffect(() => {
    if (!token) return
    const updateTimeout = () => {
      const now = Date.now()
      const idleRemaining = idleTimeoutMinutes * 60_000 - (now - lastActiveRef.current)
      const absoluteRemaining = sessionExpiresAt
        ? Date.parse(sessionExpiresAt) - now
        : Number.POSITIVE_INFINITY
      const workdayRemaining = Number.isFinite(absoluteRemaining) ? absoluteRemaining : Number.POSITIVE_INFINITY
      const remaining = Math.min(idleRemaining, workdayRemaining)
      if (remaining <= 0) {
        void expireSession(workdayRemaining <= idleRemaining ? 'workday' : 'inactivity')
        return
      }
      setIsWorkdayExpiring(workdayRemaining <= idleRemaining)
      dispatch(setWarningModal({
        open: remaining <= 120_000,
        remainingSeconds: Math.ceil(remaining / 1000),
      }))
    }
    updateTimeout()
    const timer = window.setInterval(updateTimeout, 1000)
    return () => window.clearInterval(timer)
  }, [dispatch, expireSession, idleTimeoutMinutes, sessionExpiresAt, token])

  useEffect(() => {
    if (!token || dirtyCount === 0) return
    const saved = saveDraftsToStorage(draftOwnerRef.current ?? undefined, pending)
    if (!saved && !draftBackupFailedRef.current) {
      draftBackupFailedRef.current = true
      notify(labNow()('Unable to back up unsaved grid edits in this tab.', 'በዚህ ታብ ውስጥ ያልተቀመጡ ለውጦችን ማስቀመጥ አልተቻለም።'))
    } else if (saved) {
      draftBackupFailedRef.current = false
    }
  }, [dirtyCount, notify, pending, token])

  useEffect(() => {
    const username = bootstrap?.user.username
    if (!token || !username || draftsRestoredForRef.current === username) return
    const savedDrafts = loadDraftsFromStorage(username)
    if (savedDrafts) dispatch(restoreDrafts(savedDrafts))
    draftsRestoredForRef.current = username
    if (savedDrafts) clearDraftsFromStorage()
  }, [bootstrap?.user.username, dispatch, token])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => dispatch(clearToast()), 3600)
    return () => window.clearTimeout(timer)
  }, [toast, toastSeq, dispatch])

  /* ---- Weekly grid ------------------------------------------------------ */

  const setCell = useCallback(
    (actionId: number, sequence: number, patch: Partial<PendingCell>) => {
      dispatch(setCellAction({ actionId, sequence, patch }))
    },
    [dispatch],
  )

  const discard = useCallback(() => {
    clearDraftsFromStorage()
    dispatch(discardDrafts())
  }, [dispatch])

  const save = useCallback(async () => {
    const entries = Object.entries(pending)
    if (!entries.length) {
      notify(labNow()('There is nothing to save yet.', 'እስካሁን የሚቀመጥ ነገር የለም።'))
      return false
    }
    const byId = new Map(rows.map((row) => [row.id, row]))
    const items = entries.flatMap(([key, cell]) => {
      const [actionId, sequence] = key.split(':').map(Number)
      const week = byId.get(actionId)?.weeks.find((item) => item.sequence === sequence)
      if (!week) return []
      const item: {
        action_id: number
        week_id: number
        actual_value?: number
        planned_value?: number
        variance_remark?: string
      } = {
        action_id: actionId,
        week_id: week.week_id,
      }
      if (cell.value !== undefined) item.actual_value = cell.value
      if (cell.planned !== undefined) item.planned_value = cell.planned
      if (cell.remark !== undefined) item.variance_remark = cell.remark
      return [item]
    })
    const parsed = actualBulkInputSchema.safeParse({ items })
    if (!parsed.success) {
      notify(zodFailure(parsed.error).message)
      return false
    }
    try {
      const result = await saveActuals(parsed.data).unwrap()
      clearDraftsFromStorage()
      dispatch(discardDrafts())
      notify(
        labNow()(
          `${result.saved} ${result.saved === 1 ? 'cell' : 'cells'} saved as draft.`,
          `በረቂቅነት ${result.saved} ሕዋሶች ተቀምጠዋል።`,
        ),
      )
      return true
    } catch (cause) {
      notify(errorMessage(cause))
      return false
    }
  }, [dispatch, notify, pending, rows, saveActuals])

  const submitWeek = useCallback(
    async (officeId: number, sequence: number) => {
      const week = bootstrap?.weeks.find((item) => item.sequence === sequence)
      if (week?.is_locked) {
        notify(
          labNow()(
            `Week ${sequence} is locked. Unlock it in the reporting calendar first.`,
            `ሳምንት ${sequence} ተቆልፏል። መጀመሪያ በሪፖርት የቀን መርሃግብሩ ውስጥ ይክፈቱት።`,
          ),
        )
        return 0
      }
      if (week && week.state !== 'open') {
        // Closed weeks can only be submitted by “Edit past weeks” holders; upcoming weeks never.
        if (week.state === 'upcoming' || !can('WEEKLY_ACTUAL', 'EDIT_PAST')) {
          notify(
            week.state === 'upcoming'
              ? labNow()(
                  `Week ${sequence} is still upcoming and opens on ${formatCalendarDate(week.starts_on, readPreferences().locale)}.`,
                  `ሳምንት ${sequence} እስካሁን የሚመጣ ነው፤ በ${formatCalendarDate(week.starts_on, readPreferences().locale)} ይከፈታል።`,
                )
              : labNow()(
                  `Week ${sequence} is closed and can no longer be submitted.`,
                  `ሳምንት ${sequence} ተዘግቷል፤ ከእንግዲህ ማስረከብ አይቻልም።`,
                ),
          )
          return 0
        }
      }

      // If there are unsaved pending drafts for this office, save them first
      const hasPendingForOffice = Object.entries(pending).some(([key]) => {
        const [actionId] = key.split(':').map(Number)
        const row = rows.find((r) => r.id === actionId)
        return row?.office_id === officeId
      })
      if (hasPendingForOffice) {
        const savedOk = await save()
        if (!savedOk) return 0
      }

      const weekId =
        week?.id ??
        rows.find((row) => row.office_id === officeId)?.weeks.find((cell) => cell.sequence === sequence)?.week_id
      if (!weekId) {
        notify(labNow()('This office has no plan rows for that week.', 'ይህ ጽ/ቤት ለዚያ ሳምንት የእቅድ ረድፎች የለውም።'))
        return 0
      }
      try {
        const result = await submitWeekMutation({ weekId, office_id: officeId }).unwrap()
        notify(
          labNow()(
            `${result.submitted} update${result.submitted === 1 ? '' : 's'} submitted for review.`,
            `ለግምገማ ${result.submitted} ማሻሻያዎች ተልከዋል።`,
          ),
        )
        return result.submitted
      } catch (cause) {
        notify(errorMessage(cause))
        return 0
      }
    },
    [bootstrap, can, notify, pending, rows, save, submitWeekMutation],
  )

  const decide = useCallback(
    async (approvalId: number, decision: 'APPROVE' | 'REJECT', note = '') => {
      try {
        await decideMutation({ id: approvalId, decision, note }).unwrap()
        notify(
          decision === 'APPROVE'
            ? labNow()('Weekly update approved.', 'ሳምንታዊ ማሻሻያው ጸድቋል።')
            : labNow()('Weekly update returned to the office.', 'ሳምንታዊ ማሻሻያው ወደ ጽ/ቤቱ ተመላሽ ሆኗል።'),
        )
        return true
      } catch (cause) {
        notify(errorMessage(cause))
        return false
      }
    },
    [decideMutation, notify],
  )

  const exportReport = useCallback(
    async (
      format: 'csv' | 'xlsx' | 'docx' | 'pdf' | 'pptx' = 'xlsx',
      lang = 'am',
      extra?: {
        sections?: string
        level?: 'overall' | 'cluster' | 'office'
        cluster?: number
        office?: number
        workbook?: boolean
        include_ai?: boolean
      },
    ) => {
      const toastId = sonnerToast.loading(
        format === 'pptx'
          ? labNow()('Generating PowerPoint presentation...', 'የPowerPoint (PPT) ገለጻ በማዘጋጀት ላይ...')
          : format === 'docx'
            ? labNow()('Generating Word document with analysis...', 'የWord ሰነድ ከትንተና ጋር በማዘጋጀት ላይ...')
            : format === 'pdf'
              ? labNow()('Preparing printable PDF report...', 'የPDF ሪፖርት በማዘጋጀት ላይ...')
              : format === 'xlsx'
                ? labNow()('Exporting Excel report...', 'የExcel ሪፖርት በማዘጋጀት ላይ...')
                : labNow()('Exporting CSV report...', 'የCSV ሪፖርት በማዘጋጀት ላይ...'),
      )
      try {
        const blob = await triggerExport({
          office: extra?.office ?? filters.office,
          cluster: extra?.cluster ?? filters.cluster,
          subcity: filters.subcity,
          search: filters.search,
          start: filters.start,
          end: filters.end,
          status: filters.status,
          type: format,
          lang,
          sections: extra?.sections,
          level: extra?.level,
          workbook: extra?.workbook ? '1' : undefined,
          include_ai: extra?.include_ai ? '1' : undefined,
        }).unwrap()

        if (format === 'pdf') {
          const url = URL.createObjectURL(blob)
          const printWindow = window.open(url, '_blank')
          if (printWindow) {
            printWindow.focus()
          } else {
            download(blob, 'hadaf-quarter-report-print.html')
          }
        } else {
          const ext = format === 'xlsx' ? 'xlsx' : format === 'docx' ? 'docx' : format === 'pptx' ? 'pptx' : 'csv'
          download(blob, format === 'pptx' ? 'hadaf-executive-report.pptx' : `hadaf-quarter-report.${ext}`)
        }

        sonnerToast.success(
          format === 'pptx'
            ? labNow()('PowerPoint presentation exported successfully.', 'የPowerPoint (PPT) ሪፖርት በተሳካ ሁኔታ ወርዷል።')
            : format === 'docx'
              ? labNow()('Word report exported successfully.', 'የWord ሪፖርቱ በተሳካ ሁኔታ ወርዷል።')
              : format === 'pdf'
                ? labNow()('PDF report ready for print/save.', 'የPDF ሪፖርት ለህትመት/ለማስቀመጥ ተዘጋጅቷል።')
                : format === 'xlsx'
                  ? labNow()('Report exported as Excel.', 'ሪፖርቱ በExcel ተላከ።')
                  : labNow()('Report exported as CSV.', 'ሪፖርቱ በCSV ተላከ።'),
          { id: toastId },
        )
      } catch (cause) {
        sonnerToast.error(errorMessage(cause), { id: toastId })
      }
    },
    [filters, triggerExport],
  )

  const reload = useCallback(async () => {
    dispatch(
      hadafApi.util.invalidateTags([
        'Bootstrap',
        'Plan',
        'Approvals',
        'Overview',
        'Roles',
        'Users',
        'Audit',
        'SubCities',
        'Clusters',
        'Offices',
        'Units',
        'Weeks',
      ]),
    )
  }, [dispatch])

  /* ---- Access ----------------------------------------------------------- */

  const createRole = useCallback(
    async (draft: RoleDraft) => {
      const parsed = roleInputSchema.safeParse(draft)
      if (!parsed.success) {
        notify(zodFailure(parsed.error).message)
        return false
      }
      try {
        await createRoleMutation(parsed.data).unwrap()
        notify(labNow()(`Role "${draft.name}" created.`, `ሚና "${draft.name}" ተፈጠረ።`))
        return true
      } catch (cause) {
        notify(errorMessage(cause))
        return false
      }
    },
    [createRoleMutation, notify],
  )

  const updateRole = useCallback(
    async (id: number, patch: RolePatch) => {
      const parsed = rolePatchSchema.safeParse(patch)
      if (!parsed.success) {
        notify(zodFailure(parsed.error).message)
        return false
      }
      try {
        await updateRoleMutation({ id, patch: parsed.data }).unwrap()
        notify(labNow()('Role updated.', 'ሚናው ተሻሽሏል።'))
        return true
      } catch (cause) {
        notify(errorMessage(cause))
        return false
      }
    },
    [notify, updateRoleMutation],
  )

  const deleteRole = useCallback(
    async (id: number) => {
      try {
        await deleteRoleMutation(id).unwrap()
        notify(labNow()('Role deleted.', 'ሚናው ተጠፍቷል።'))
        return true
      } catch (cause) {
        notify(errorMessage(cause))
        return false
      }
    },
    [deleteRoleMutation, notify],
  )

  const createUser = useCallback(
    async (draft: UserDraft) => {
      const parsed = userInputSchema.safeParse(draft)
      if (!parsed.success) {
        notify(zodFailure(parsed.error).message)
        return false
      }
      try {
        const created = await createUserMutation(parsed.data).unwrap()
        notify(labNow()(`User @${created.username} created successfully.`, `ተጠቃሚ @${created.username} በተሳካ ሁኔታ ተፈጠረ።`))
        return true
      } catch (cause) {
        notify(errorMessage(cause))
        return false
      }
    },
    [createUserMutation, notify],
  )

  const updateUser = useCallback(
    async (id: number, patch: UserPatch) => {
      const parsed = userPatchSchema.safeParse(patch)
      if (!parsed.success) {
        notify(zodFailure(parsed.error).message)
        return false
      }
      try {
        await updateUserMutation({ id, patch: parsed.data }).unwrap()
        notify(labNow()('User updated successfully.', 'ተጠቃሚው በተሳካ ሁኔታ ተሻሽሏል።'))
        return true
      } catch (cause) {
        notify(errorMessage(cause))
        return false
      }
    },
    [notify, updateUserMutation],
  )

  const deleteUser = useCallback(
    async (id: number) => {
      try {
        await deleteUserMutation(id).unwrap()
        notify(labNow()('User account deleted.', 'የተጠቃሚ መለያው ተጠፍቷል።'))
        return true
      } catch (cause) {
        notify(errorMessage(cause))
        return false
      }
    },
    [deleteUserMutation, notify],
  )

  const unlockUser = useCallback(
    async (id: number) => {
      try {
        await unlockUserMutation(id).unwrap()
        notify(labNow()('Account unlocked. The person can sign in again.', 'መለያው ተከፍቷል። ተጠቃሚው እንደገና መግባት ይችላል።'))
        return true
      } catch (cause) {
        notify(errorMessage(cause))
        return false
      }
    },
    [notify, unlockUserMutation],
  )

  const saveRoleRules = useCallback(
    async (roleId: number, rules: RoleRule[]) => {
      const parsed = roleRulesInputSchema.safeParse({ rules })
      if (!parsed.success) {
        notify(zodFailure(parsed.error).message)
        return false
      }
      try {
        await saveRoleRulesMutation({ roleId, rules: parsed.data.rules }).unwrap()
        notify(labNow()('Permission rules saved.', 'የፈቃድ ደንቦች ተቀምጠዋል።'))
        return true
      } catch (cause) {
        notify(errorMessage(cause))
        return false
      }
    },
    [notify, saveRoleRulesMutation],
  )

  const saveUserAssignments = useCallback(
    async (userId: number, assignments: AssignmentInput[]) => {
      const parsed = assignmentsInputSchema.safeParse({ assignments })
      if (!parsed.success) {
        notify(zodFailure(parsed.error).message)
        return false
      }
      try {
        await saveAssignmentsMutation({ userId, assignments: parsed.data.assignments }).unwrap()
        notify(labNow()('Assignments saved.', 'ምድቦች ተቀምጠዋል።'))
        return true
      } catch (cause) {
        notify(errorMessage(cause))
        return false
      }
    },
    [notify, saveAssignmentsMutation],
  )

  /* ---- Structure and plan ----------------------------------------------- */

  const saveSubCity = useCallback(
    async (draft: (SubCityDraft & { id?: number }) | (Partial<SubCityDraft> & { id: number })) => {
      const { id, ...body } = draft
      const schema = id ? subCityInputSchema.partial() : subCityInputSchema
      const parsed = schema.safeParse(body)
      if (!parsed.success) {
        notify(zodFailure(parsed.error).message)
        return false
      }
      try {
        if (id) await updateSubCity({ id, patch: parsed.data }).unwrap()
        else await createSubCity(parsed.data as SubCityDraft).unwrap()
        notify(id ? labNow()('Sub-city updated.', 'ክፍለ ከተማው ተሻሽሏል።') : labNow()('Sub-city onboarded.', 'አዲስ ክፍለ ከተማ ተከፍቷል።'))
        return true
      } catch (cause) {
        notify(errorMessage(cause))
        return false
      }
    },
    [createSubCity, notify, updateSubCity],
  )

  const removeSubCity = useCallback(
    async (id: number) => {
      try {
        await deleteSubCity(id).unwrap()
        notify(labNow()('Sub-city removed.', 'ክፍለ ከተማው ተወግዷል።'))
        return true
      } catch (cause) {
        notify(errorMessage(cause))
        return false
      }
    },
    [deleteSubCity, notify],
  )

  const saveCluster = useCallback(
    async (draft: (ClusterDraft & { id?: number }) | (Partial<ClusterDraft> & { id: number })) => {
      const { id, ...body } = draft
      const schema = id ? clusterInputSchema.partial() : clusterInputSchema
      const parsed = schema.safeParse(body)
      if (!parsed.success) {
        notify(zodFailure(parsed.error).message)
        return false
      }
      try {
        if (id) await updateCluster({ id, patch: parsed.data }).unwrap()
        else await createCluster(parsed.data as ClusterDraft).unwrap()
        notify(id ? labNow()('Cluster updated.', 'ክላስተሩ ተሻሽሏል።') : labNow()('Cluster added.', 'ክላስተር ተጨምሯል።'))
        return true
      } catch (cause) {
        notify(errorMessage(cause))
        return false
      }
    },
    [createCluster, notify, updateCluster],
  )

  const removeCluster = useCallback(
    async (id: number) => {
      try {
        await deleteCluster(id).unwrap()
        notify(labNow()('Cluster deleted.', 'ክላስተሩ ተጠፍቷል።'))
        return true
      } catch (cause) {
        notify(errorMessage(cause))
        return false
      }
    },
    [deleteCluster, notify],
  )

  const saveOffice = useCallback(
    async (draft: (OfficeDraft & { id?: number }) | (Partial<OfficeDraft> & { id: number })) => {
      const { id, ...body } = draft
      const schema = id ? officeInputSchema.partial() : officeInputSchema
      const parsed = schema.safeParse(body)
      if (!parsed.success) {
        notify(zodFailure(parsed.error).message)
        return false
      }
      try {
        if (id) await updateOffice({ id, patch: parsed.data }).unwrap()
        else await createOffice(parsed.data as OfficeDraft).unwrap()
        notify(id ? labNow()('Office updated.', 'ጽ/ቤቱ ተሻሽሏል።') : labNow()('Office added.', 'ጽ/ቤት ተጨምሯል።'))
        return true
      } catch (cause) {
        notify(errorMessage(cause))
        return false
      }
    },
    [createOffice, notify, updateOffice],
  )

  const createOfficeWithId = useCallback(
    async (draft: OfficeDraft): Promise<number | null> => {
      const parsed = officeInputSchema.safeParse(draft)
      if (!parsed.success) {
        notify(zodFailure(parsed.error).message)
        return null
      }
      try {
        const created = await createOffice(parsed.data).unwrap()
        notify(labNow()('Office added.', 'ጽ/ቤት ተጨምሯል።'))
        return created.id
      } catch (cause) {
        notify(errorMessage(cause))
        return null
      }
    },
    [createOffice, notify],
  )

  const removeOffice = useCallback(
    async (id: number, force = false) => {
      try {
        await deleteOffice({ id, force }).unwrap()
        notify(labNow()('Office deleted.', 'ጽ/ቤቱ ተጠፍቷል።'))
        return true
      } catch (cause) {
        notify(errorMessage(cause))
        return false
      }
    },
    [deleteOffice, notify],
  )

  const addMetric = useCallback(
    async (draft: MetricDraft) => {
      const parsed = metricInputSchema.safeParse(draft)
      if (!parsed.success) {
        notify(zodFailure(parsed.error).message)
        return false
      }
      try {
        await createUnit(parsed.data).unwrap()
        notify(labNow()('Metric added.', 'መለኪያ ተጨምሯል።'))
        return true
      } catch (cause) {
        notify(errorMessage(cause))
        return false
      }
    },
    [createUnit, notify],
  )

  const updateMetric = useCallback(
    async (id: number, patch: Partial<MetricDraft>) => {
      const parsed = metricInputSchema.partial().safeParse(patch)
      if (!parsed.success) {
        notify(zodFailure(parsed.error).message)
        return false
      }
      try {
        await updateUnitMutation({ id, patch: parsed.data }).unwrap()
        notify(labNow()('Metric updated.', 'መለኪያው ተሻሽሏል።'))
        return true
      } catch (cause) {
        notify(errorMessage(cause))
        return false
      }
    },
    [notify, updateUnitMutation],
  )

  const removeMetric = useCallback(
    async (id: number) => {
      try {
        await deleteUnit(id).unwrap()
        notify(labNow()('Metric deleted.', 'መለኪያው ተጠፍቷል።'))
        return true
      } catch (cause) {
        notify(errorMessage(cause))
        return false
      }
    },
    [deleteUnit, notify],
  )

  const addAction = useCallback(
    async (draft: ActionDraft, onCreated?: (id: number) => void) => {
      const parsed = actionInputSchema.safeParse(draft)
      if (!parsed.success) {
        notify(zodFailure(parsed.error).message)
        return false
      }
      try {
        const res = await createAction(parsed.data).unwrap()
        if (res?.id && onCreated) onCreated(res.id)
        notify(labNow()('Action item added.', 'ተግባር ተጨምሯል።'))
        return true
      } catch (cause) {
        notify(errorMessage(cause))
        return false
      }
    },
    [createAction, notify],
  )

  const editAction = useCallback(
    async (id: number, patch: ActionPatch) => {
      const parsed = actionPatchSchema.safeParse(patch)
      if (!parsed.success) {
        notify(zodFailure(parsed.error).message)
        return false
      }
      try {
        await updateAction({ id, patch: parsed.data }).unwrap()
        notify(labNow()('Action item updated.', 'ተግባሩ ተሻሽሏል።'))
        return true
      } catch (cause) {
        notify(errorMessage(cause))
        return false
      }
    },
    [notify, updateAction],
  )

  const removeAction = useCallback(
    async (id: number, force = false) => {
      try {
        await deleteAction({ id, force }).unwrap()
        notify(labNow()('Action item deleted.', 'ተግባሩ ተጠፍቷል።'))
        return true
      } catch (cause) {
        notify(errorMessage(cause))
        return false
      }
    },
    [deleteAction, notify],
  )

  const createGoal = useCallback(
    async (draft: GoalDraft) => {
      const parsed = goalInputSchema.safeParse(draft)
      if (!parsed.success) {
        notify(zodFailure(parsed.error).message)
        return false
      }
      try {
        await createGoalMutation(parsed.data).unwrap()
        notify(labNow()('Outcome goal added.', 'የውጤት ግብ ተጨምሯል።'))
        return true
      } catch (cause) {
        notify(errorMessage(cause))
        return false
      }
    },
    [createGoalMutation, notify],
  )

  const removeGoal = useCallback(
    async (id: number, force = false) => {
      try {
        await deleteGoalMutation({ id, force }).unwrap()
        notify(labNow()('Outcome goal deleted.', 'የውጤት ግብ ተጠፍቷል።'))
        return true
      } catch (cause) {
        notify(errorMessage(cause))
        return false
      }
    },
    [deleteGoalMutation, notify],
  )

  const renameGoal = useCallback(
    async (id: number, patch: GoalPatch) => {
      const parsed = goalPatchSchema.safeParse(patch)
      if (!parsed.success) {
        notify(zodFailure(parsed.error).message)
        return false
      }
      try {
        await updateGoal({ id, patch: parsed.data }).unwrap()
        notify(labNow()('Outcome goal updated.', 'የውጤት ግብ ተሻሽሏል።'))
        return true
      } catch (cause) {
        notify(errorMessage(cause))
        return false
      }
    },
    [notify, updateGoal],
  )

  /* ---- Derived ---------------------------------------------------------- */

  // A sub-city filter reaches the rows through their cluster, which is the only
  // place the container is named. `null` means "every container".
  const subcityClusterIds = useMemo(() => {
    if (filters.subcity === 'all') return null
    return new Set(
      (bootstrap?.clusters ?? [])
        .filter((cluster) => cluster.subcity_id === filters.subcity)
        .map((cluster) => cluster.id),
    )
  }, [bootstrap, filters.subcity])

  const visibleRows = useMemo(
    () =>
      rows.filter(
        (row) =>
          (filters.office === 'all' || row.office_id === filters.office) &&
          (filters.cluster === 'all' || row.cluster_id === filters.cluster) &&
          (filters.subcity === 'all' || subcityClusterIds === null || subcityClusterIds.has(row.cluster_id)) &&
          matchesSearch(row, filters.search),
      ),
    [rows, filters, subcityClusterIds],
  )

  const currentWeek = useMemo(() => {
    const weeks = bootstrap?.weeks ?? []
    if (!weeks.length) return 1
    const open = weeks.find((week) => week.state === 'open')
    if (open) return open.sequence
    const upcoming = weeks.filter((week) => week.state === 'upcoming')
    if (upcoming.length) return upcoming[0].sequence
    return weeks[weeks.length - 1].sequence
  }, [bootstrap])

  const officeById = useCallback((id: number) => bootstrap?.offices.find((office) => office.id === id), [bootstrap])

  const loadAudit = useCallback(
    async (params: AuditQuery = {}) => {
      const result = await dispatch(hadafApi.endpoints.listAudit.initiate(params, { subscribe: false })).unwrap()
      return result
    },
    [dispatch],
  )

  const loadApprovals = useCallback(
    async (params: ApprovalsQuery) => {
      const result = await dispatch(hadafApi.endpoints.listApprovals.initiate(params, { subscribe: false })).unwrap()
      return result
    },
    [dispatch],
  )

  const mode: Mode = !hydrated ? 'booting' : !token ? 'login' : bootstrap ? 'live' : 'booting'
  const error = bootstrapError ? errorMessage(bootstrapError) : null

  const value: WorkspaceValue = {
    mode,
    loading: mode === 'booting',
    error,
    bootstrap: bootstrap ?? null,
    rows,
    visibleRows,
    approvals,
    overview,
    filters,
    pending,
    dirtyCount: Object.keys(pending).length,
    saving: saveActualsState.isLoading,
    toast,
    pendingApprovals: pendingData?.count ?? approvals.filter((item) => item.status === 'PENDING').length,
    roles,
    subcities,
    usersTotal,
    goals,
    permissionCatalog: bootstrap?.permission_catalog ?? [],
    currentWeek,
    isSuperAdmin: Boolean(bootstrap?.user.is_superuser),
    setFilters: (patch: Partial<Filters>) => dispatch(patchFilters(patch)),
    setCell,
    discard,
    save,
    submitWeek,
    decide,
    exportReport,
    reload,
    signIn,
    signOut,
    createRole,
    updateRole,
    deleteRole,
    createUser,
    updateUser,
    unlockUser,
    deleteUser,
    saveRoleRules,
    saveUserAssignments,
    saveCluster,
    removeCluster,
    saveSubCity,
    removeSubCity,
    saveOffice,
    createOfficeWithId,
    removeOffice,
    addMetric,
    updateMetric,
    removeMetric,
    addAction,
    editAction,
    removeAction,
    createGoal,
    updateGoal: renameGoal,
    removeGoal,
    renameGoal,
    notify,
    confirmDelete,
    can,
    officeById,
    loadAudit,
    loadApprovals,
  }

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
      <SessionTimeoutModal
        open={warningOpen && Boolean(token)}
        remainingSeconds={warningRemainingSeconds}
        dirtyCount={dirtyCount}
        locale={readPreferences().locale}
        isWorkdayExpiring={isWorkdayExpiring}
        onStaySignedIn={() => void staySignedIn()}
        onLogOut={() => void timeoutLogOut()}
      />
    </WorkspaceContext.Provider>
  )
}

export function useWorkspace(): WorkspaceValue {
  const context = useContext(WorkspaceContext)
  if (!context) throw new Error('useWorkspace must be used inside <WorkspaceProvider>')
  return context
}

/** Handy for components that only need the permission check. */
export function usePermission() {
  const { can } = useWorkspace()
  return can
}
