/**
 * The single RTK Query slice that talks to Django.
 *
 * Each endpoint declares the Zod schema it expects back (`responseSchema`) and,
 * where it is cheap, the schema its argument must satisfy (`argSchema`).
 * Redux Toolkit runs those schemas itself, so a serializer drift becomes a
 * normal request error instead of an undefined deep inside a table.
 */

import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react'
type StandardSchemaV1<T> = any
import { z } from 'zod'

import {
  API_URL,
  failure,
  getToken,
  setToken,
  setSessionMeta,
  setSessionNotice,
  type RequestError,
} from '@/api/client'
import {
  clearSession,
  setToken as setSessionToken,
  setSessionMeta as setSessionMetaAction,
} from '@/api/slices/session-slice'
import {
  actionInputSchema,
  actionListSchema,
  actionPatchSchema,
  actionRowSchema,
  actualBulkInputSchema,
  aiApplyTranslationsInputSchema,
  aiApplyTranslationsResponseSchema,
  aiBatchLocalizeInputSchema,
  aiBatchLocalizeResponseSchema,
  aiLocalizeInputSchema,
  aiLocalizeResponseSchema,
  approvalListSchema,
  approvalSchema,
  assignmentsInputSchema,
  auditQuerySchema,
  auditResponseSchema,
  bootstrapSchema,
  calendarQuarterSchema,
  calendarYearSchema,
  clusterInputSchema,
  clusterSummarySchema,
  createdActionSchema,
  deletedSchema,
  goalInputSchema,
  goalPatchSchema,
  goalSummarySchema,
  reportAnalyticsSchema,
  woredaInputSchema,
  woredaItemSchema,
  woredaListSchema,
  languageInputSchema,
  languageListSchema,
  languagePatchInputSchema,
  languageResultsSchema,
  loginInputSchema,
  loginResponseSchema,
  metricInputSchema,
  metricUnitSchema,
  officeInputSchema,
  officeSummarySchema,
  overviewSchema,
  planningCalendarSchema,
  planningSettingsInputSchema,
  planningSettingsPayloadSchema,
  quarterInputSchema,
  roleDefinitionSchema,
  roleInputSchema,
  rolePatchSchema,
  roleRulesInputSchema,
  savedSchema,
  sessionUserSchema,
  subCityInputSchema,
  subCitySchema,
  submitWeekInputSchema,
  thresholdInputSchema,
  thresholdSchema,
  translationInputSchema,
  translationSavedSchema,
  uiStringListSchema,
  userInputSchema,
  userListSchema,
  userPatchSchema,
  weekAdminSchema,
  weekListSchema,
  weekPatchSchema,
  workspaceUserSchema,
  yearInputSchema,
  type ActionDraft,
  type ActionPatch,
  type ActionRow,
  type ActionListResponse,
  type ActualBulkInput,
  type AiApplyTranslationsInput,
  type AiApplyTranslationsResponse,
  type AiBatchLocalizeInput,
  type AiBatchLocalizeResponse,
  type AiLocalizeInput,
  type AiLocalizeResponse,
  type ApprovalItem,
  type ApprovalList,
  type AssignmentsInput,
  type AuditQuery,
  type AuditResponse,
  type Bootstrap,
  type CalendarQuarter,
  type CalendarYear,
  type ClusterDraft,
  type ClusterSummary,
  type CreatedAction,
  type DecisionInput,
  type Deleted,
  type ExportQuery,
  type GoalDraft,
  type GoalPatch,
  type GoalSummary,
  type LanguageInput,
  type LanguageList,
  type LanguagePatchInput,
  type LanguageResults,
  type TranslationInput,
  type UiStringList,
  type LoginInput,
  type LoginResponse,
  type MetricDraft,
  type MetricUnit,
  type OfficeDraft,
  type OfficeSummary,
  type OverviewPayload,
  type PlanningCalendar,
  type PlanningSettingsInput,
  type PlanningSettingsPayload,
  type QuarterInput,
  type ReportAnalyticsResponse,
  type RoleDefinition,
  type WoredaInput,
  type WoredaItem,
  type WoredaListResponse,
  type RoleDraft,
  type RolePatch,
  type RoleRulesInput,
  type Saved,
  type SessionUser,
  type SubCityDraft,
  type SubCityInfo,
  type SubmitWeekInput,
  type ThresholdInput,
  type Thresholds,
  type UserDraft,
  type UserList,
  type UserPatch,
  type UserQuery,
  type WeekAdmin,
  type WeekList,
  type WeekPatch,
  type WorkspaceUser,
  type YearInput,
} from '@/lib/schemas'

/**
 * RTK Query types each schema as `StandardSchemaV1<T>` — one generic, so the
 * declared input and output must be the same type. Zod keeps them apart
 * (a co-erced number reads `unknown` in, `number` out), so the input side is
 * erased here. The runtime contract is untouched: RTK still calls Zod's own
 * `~standard.validate` and uses the value it returns.
 */
function wire<T>(schema: z.ZodType<T>): StandardSchemaV1<T> {
  return schema as unknown as StandardSchemaV1<T>
}

const detailSchema = z.object({ detail: z.string() })
const countSchema = <T extends z.ZodTypeAny>(item: T) => z.object({ count: z.number(), results: z.array(item) })

/* ---- Base query ---------------------------------------------------------- */

let refreshPromise: Promise<string | null> | null = null
let refreshFailureCode: string | null = null

export async function requestTokenRefresh(): Promise<string | null> {
  if (refreshPromise) return refreshPromise
  refreshPromise = (async () => {
    refreshFailureCode = null
    try {
      const response = await fetch(`${API_URL}/api/auth/refresh/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        credentials: 'include',
      })
      if (!response.ok) {
        const data = await response.json().catch(() => null) as { code?: string } | null
        refreshFailureCode = data?.code ?? null
        return null
      }
      const data = await response.json()
      const newToken = (data.access_token || data.token) as string | undefined
      if (newToken) {
        setToken(newToken)
        setSessionMeta({
          idleTimeoutMinutes: data.idle_timeout_minutes ?? 30,
          sessionExpiresAt: data.session_expires_at ?? null,
          issuedAt: new Date().toISOString(),
        })
        return newToken
      }
      return null
    } catch {
      return null
    } finally {
      refreshPromise = null
    }
  })()
  return refreshPromise
}

const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_URL,
  prepareHeaders: (headers) => {
    const token = getToken()
    if (token) {
      headers.set('Authorization', token.toLowerCase().startsWith('bearer ') ? token : `Bearer ${token}`)
    }
    return headers
  },
  credentials: 'include',
})

function describe(error: FetchBaseQueryError): RequestError {
  if (typeof error.status === 'number') {
    return failure(error.data, error.status)
  }
  if (error.status === 'FETCH_ERROR') {
    return { status: 0, message: 'The API did not answer. Is the Django server running?' }
  }
  if (error.status === 'TIMEOUT_ERROR') {
    return { status: 0, message: 'The API did not answer in time.' }
  }
  if (error.status === 'PARSING_ERROR') {
    // A Django 404/500 page is HTML, so the transport cannot parse it. Keep the
    // status in the sentence: it tells "wrong port" apart from "server crashed".
    return {
      status: error.originalStatus,
      message: `The API answered with something that is not JSON (HTTP ${error.originalStatus}).`,
    }
  }
  return { status: String(error.status), message: 'The request failed.' }
}

const baseQuery: BaseQueryFn<string | FetchArgs, unknown, RequestError> = async (args, api, extra) => {
  let result = await rawBaseQuery(args, api, extra)

  if (result.error && result.error.status === 401) {
    const url = typeof args === 'string' ? args : args.url
    if (!url.includes('/api/auth/login') && !url.includes('/api/auth/refresh') && !url.includes('/api/auth/logout')) {
      const newToken = await requestTokenRefresh()
      if (newToken) {
        api.dispatch(setSessionToken(newToken))
        result = await rawBaseQuery(args, api, extra)
      } else {
        try {
          await fetch(`${API_URL}/api/auth/logout/`, { method: 'POST', credentials: 'include' })
        } catch (error) {
          console.error('Could not revoke the expired server session.', error)
        }
        const type = refreshFailureCode === 'IDLE_TIMEOUT_EXPIRED'
          ? 'inactivity'
          : refreshFailureCode === 'WORKDAY_TIMEOUT_EXPIRED'
            ? 'workday'
            : 'revoked'
        const message = type === 'inactivity'
          ? 'Your session expired after inactivity. Sign in again.'
          : type === 'workday'
            ? 'Your workday session has ended. Sign in again.'
            : 'Your session expired. Sign in again.'
        const messageAm = type === 'inactivity'
          ? 'በእንቅስቃሴ ማነስ ምክንያት ክፍለ ጊዜዎ አልቋል። እንደገና ይግቡ።'
          : type === 'workday'
            ? 'የስራ ቀን ክፍለ ጊዜዎ አልቋል። እንደገና ይግቡ።'
            : 'ክፍለ ጊዜዎ አልቋል። እንደገና ይግቡ።'
        setSessionNotice({ type, message, messageAm, timestamp: new Date().toISOString() })
        setToken(null)
        setSessionMeta(null)
        api.dispatch(clearSession())
        api.dispatch(hadafApi.util.resetApiState())
      }
    }
  }

  if (result.error) return { error: describe(result.error) }
  return { data: result.data, meta: result.meta }
}

/** Drop the values the API reads as "no filter", so URLs stay canonical. */
function compact(params: Record<string, unknown>): Record<string, string | number> {
  const out: Record<string, string | number> = {}
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '' || value === 'all') continue
    out[key] = value as string | number
  }
  return out
}

type ActionQuery = { office?: number | 'all'; cluster?: number | 'all'; search?: string; quarter?: number }
/** One status, `ALL`, or a comma list such as `APPROVED,REJECTED`. */
type ApprovalStatusFilter = 'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL' | 'APPROVED,REJECTED'
type ApprovalQuery = {
  status: ApprovalStatusFilter
  office?: number | 'all'
  week?: number | 'all'
  limit?: number
  offset?: number
}
type OverviewQuery = { office?: number | 'all'; cluster?: number | 'all' }
type PlanSubmission = {
  id: number
  office_id: number
  office: string
  cluster: string
  quarter_id: number
  quarter: string
  fiscal_year: string
  status: 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED'
  submitted_by: string
  submitted_by_id: number | null
  submitted_at: string | null
  decided_by: string
  decided_at: string | null
  note: string
}

export const hadafApi = createApi({
  reducerPath: 'hadafApi',
  baseQuery,
  tagTypes: [
    'Session',
    'Bootstrap',
    'Plan',
    'Approvals',
    'Overview',
    'Thresholds',
    'Calendar',
    'Roles',
    'Users',
    'Audit',
    'SubCities',
    'Clusters',
    'Offices',
    'Woredas',
    'Analytics',
    'Units',
    'Goals',
    'Weeks',
    'Languages',
  ],
  // A payload that no longer matches its schema is an error, never a silent
  // `undefined` in the UI.
  onSchemaFailure: (error, info) => {
    if (process.env.NODE_ENV !== 'production') {
      console.error(`[hadaf-api] ${info.endpoint} → ${error.schemaName}`, error.issues)
    }
  },
  catchSchemaFailure: (error, info) => ({
    status: 'SCHEMA_ERROR',
    message: `${info.endpoint} returned a payload that does not match ${error.schemaName}: ${
      error.issues?.[0]?.message ?? 'invalid payload'
    }`,
  }),
  endpoints: (build) => ({
    /* ---- Session -------------------------------------------------------- */

    login: build.mutation<LoginResponse, LoginInput>({
      query: (body) => ({ url: '/api/auth/login/', method: 'POST', body }),
      argSchema: wire(loginInputSchema),
      responseSchema: wire(loginResponseSchema),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        const { data } = await queryFulfilled
        const token = data.access_token || data.token
        setToken(token)
        setSessionMeta({
          idleTimeoutMinutes: data.idle_timeout_minutes ?? 30,
          sessionExpiresAt: data.session_expires_at ?? null,
          issuedAt: new Date().toISOString(),
        })
        dispatch(setSessionToken(token))
        dispatch(
          setSessionMetaAction({
            idleTimeoutMinutes: data.idle_timeout_minutes ?? 30,
            sessionExpiresAt: data.session_expires_at ?? null,
          }),
        )
      },
      invalidatesTags: ['Session', 'Bootstrap'],
    }),

    refreshSession: build.mutation<
      { token: string; access_token: string; expires_in: number; idle_timeout_minutes: number; session_expires_at: string; user: SessionUser },
      void
    >({
      query: () => ({ url: '/api/auth/refresh/', method: 'POST' }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled
          const token = data.access_token || data.token
          setToken(token)
          setSessionMeta({
            idleTimeoutMinutes: data.idle_timeout_minutes ?? 30,
            sessionExpiresAt: data.session_expires_at ?? null,
            issuedAt: new Date().toISOString(),
          })
          dispatch(setSessionToken(token))
          dispatch(
            setSessionMetaAction({
              idleTimeoutMinutes: data.idle_timeout_minutes ?? 30,
              sessionExpiresAt: data.session_expires_at ?? null,
            }),
          )
        } catch {
          /* handled by caller */
        }
      },
      invalidatesTags: ['Session'],
    }),

    logout: build.mutation<{ detail: string }, void>({
      query: () => ({ url: '/api/auth/logout/', method: 'POST' }),
      responseSchema: wire(detailSchema),
      async onQueryStarted(_arg, { queryFulfilled }) {
        try {
          await queryFulfilled
        } finally {
          setToken(null)
          setSessionMeta(null)
        }
      },
      invalidatesTags: ['Session'],
    }),

    recordActivity: build.mutation<{ detail: string }, void>({
      query: () => ({ url: '/api/auth/activity/', method: 'POST' }),
      responseSchema: wire(detailSchema),
    }),

    me: build.query<SessionUser, void>({
      query: () => '/api/auth/me/',
      responseSchema: wire(sessionUserSchema),
      providesTags: ['Session'],
    }),

    bootstrap: build.query<Bootstrap, void>({
      query: () => '/api/bootstrap/',
      responseSchema: wire(bootstrapSchema),
      providesTags: ['Bootstrap'],
    }),

    /* ---- Weekly execution ----------------------------------------------- */

    listActions: build.query<ActionListResponse, ActionQuery | void>({
      query: (params) => {
        const p = (params || {}) as Partial<ActionQuery>
        return {
          url: '/api/actions/',
          params: compact({ office: p.office, cluster: p.cluster, search: p.search, quarter: p.quarter }),
        }
      },
      responseSchema: wire(actionListSchema),
      providesTags: ['Plan'],
    }),

    saveActuals: build.mutation<{ saved: number; ids: number[] }, ActualBulkInput>({
      query: (body) => ({ url: '/api/actuals/bulk/', method: 'POST', body }),
      argSchema: wire(actualBulkInputSchema),
      responseSchema: wire(z.object({ saved: z.number(), ids: z.array(z.number()) })),
      invalidatesTags: ['Bootstrap', 'Plan', 'Approvals', 'Overview', 'Audit'],
    }),

    submitWeek: build.mutation<{ submitted: number }, SubmitWeekInput & { weekId: number }>({
      query: ({ weekId, ...body }) => ({ url: `/api/weeks/${weekId}/submit/`, method: 'POST', body }),
      responseSchema: wire(z.object({ submitted: z.number() })),
      invalidatesTags: ['Bootstrap', 'Plan', 'Approvals', 'Overview', 'Audit'],
    }),

    /* ---- Reporting calendar --------------------------------------------- */

    listWeeks: build.query<WeekList, { quarter?: number } | void>({
      query: (params) => {
        const p = (params || {}) as { quarter?: number }
        return { url: '/api/weeks/', params: compact({ quarter: p.quarter }) }
      },
      responseSchema: wire(weekListSchema),
      providesTags: ['Weeks'],
    }),

    updateWeek: build.mutation<WeekAdmin, { id: number; patch: WeekPatch }>({
      query: ({ id, patch }) => ({ url: `/api/weeks/${id}/`, method: 'PATCH', body: patch }),
      argSchema: wire(z.object({ id: z.number(), patch: weekPatchSchema })),
      responseSchema: wire(weekAdminSchema),
      invalidatesTags: ['Weeks', 'Bootstrap', 'Plan', 'Approvals', 'Overview', 'Audit'],
    }),

    /* ---- Fiscal calendar: years, quarters, settings ---------------------- */

    planningCalendar: build.query<PlanningCalendar, void>({
      query: () => '/api/calendar/',
      responseSchema: wire(planningCalendarSchema),
      providesTags: ['Calendar'],
    }),

    createQuarter: build.mutation<PlanningCalendar & { quarter: CalendarQuarter }, QuarterInput>({
      query: (body) => ({ url: '/api/calendar/quarters/', method: 'POST', body }),
      argSchema: wire(quarterInputSchema),
      responseSchema: wire(planningCalendarSchema.extend({ quarter: calendarQuarterSchema })),
      invalidatesTags: ['Calendar', 'Bootstrap', 'Weeks', 'Plan', 'Overview', 'Audit'],
    }),

    activateQuarter: build.mutation<PlanningCalendar, number>({
      query: (id) => ({ url: `/api/calendar/quarters/${id}/activate/`, method: 'POST', body: {} }),
      responseSchema: wire(planningCalendarSchema),
      // Every page that reads "the current quarter" has to reload with it.
      invalidatesTags: ['Calendar', 'Bootstrap', 'Weeks', 'Plan', 'Overview', 'Approvals', 'Audit'],
    }),

    openFiscalYear: build.mutation<PlanningCalendar & { year: CalendarYear }, YearInput>({
      query: (body) => ({ url: '/api/calendar/years/', method: 'POST', body }),
      argSchema: wire(yearInputSchema),
      responseSchema: wire(planningCalendarSchema.extend({ year: calendarYearSchema })),
      invalidatesTags: ['Calendar', 'Bootstrap', 'Audit'],
    }),

    planningSettings: build.query<PlanningSettingsPayload, void>({
      query: () => '/api/calendar/settings/',
      responseSchema: wire(planningSettingsPayloadSchema),
      providesTags: ['Calendar'],
    }),

    savePlanningSettings: build.mutation<PlanningSettingsPayload, PlanningSettingsInput>({
      query: (body) => ({ url: '/api/calendar/settings/', method: 'PUT', body }),
      argSchema: wire(planningSettingsInputSchema),
      responseSchema: wire(planningSettingsPayloadSchema),
      // The settings decide the next quarter, so the calendar is stale too.
      invalidatesTags: ['Calendar', 'Bootstrap', 'Weeks', 'Overview', 'Audit'],
    }),

    /* ---- Plan Templates & Imports --------------------------------------- */

    importPlanExcel: build.mutation<
      {
        success: boolean
        imported_actions: number
        imported_goals: number
        imported_quarters: number
        quarter_ids: number[]
      },
      FormData
    >({
      query: (formData) => ({
        url: '/api/plan/import-excel/',
        method: 'POST',
        body: formData,
      }),
      invalidatesTags: ['Plan', 'Weeks', 'Overview', 'Bootstrap', 'Audit'],
    }),

    importPlanPreviousQuarter: build.mutation<
      {
        success: boolean
        copied_actions: number
        source_quarter?: string
        target_quarter?: string
        source_year?: string
        target_year?: string
      },
      | { source_quarter_id: number; target_quarter_id: number }
      | { source_year_id: number; target_year_id: number }
    >({
      query: (body) => ({
        url: '/api/plan/import-previous/',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Plan', 'Weeks', 'Overview', 'Bootstrap', 'Audit'],
    }),

    importHistoricalQuarter: build.mutation<
      {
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
      },
      FormData | Record<string, unknown>
    >({
      query: (body) => ({
        url: '/api/plan/import-historical/',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Plan', 'Weeks', 'Overview', 'Bootstrap', 'Calendar', 'Audit'],
    }),

    previewHistoricalQuarter: build.mutation<
      {
        success: boolean
        year: number
        quarter_sequence: number
        import_type: 'combined' | 'plan' | 'report'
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
      },
      FormData | Record<string, unknown>
    >({
      query: (body) => ({
        url: '/api/plan/import-historical/',
        method: 'POST',
        body,
      }),
    }),

    harmonizeHistoricalData: build.mutation<
      {
        success: boolean
        ai_enhanced: boolean
        harmonized_count: number
        rows: Array<{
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
        }>
        warnings?: string[]
      },
      {
        rows: unknown[]
        import_type: string
      }
    >({
      query: (body) => ({
        url: '/api/plan/ai-harmonize/',
        method: 'POST',
        body,
      }),
    }),

    historicalQuarterSummaries: build.query<
      {
        quarters: Array<{
          year: number
          quarter_sequence: number
          quarter_id: number
          quarter: string
          actions: number
          goals: number
          total_target: number
          total_actual: number
          start_date: string
          end_date: string
        }>
      },
      void
    >({
      query: () => '/api/plan/import-historical/',
      providesTags: ['Calendar'],
    }),

    planSubmissions: build.query<
      { results: PlanSubmission[] },
      { quarter_id?: number } | void
    >({
      query: (params) => ({
        url: '/api/plan/submissions/',
        params: params && params.quarter_id ? { quarter_id: params.quarter_id } : undefined,
      }),
      providesTags: ['Plan'],
    }),

    submitPlan: build.mutation<{ results: PlanSubmission[] }, { quarter_id: number }>({
      query: (body) => ({ url: '/api/plan/submissions/', method: 'POST', body }),
      invalidatesTags: ['Plan', 'Weeks', 'Overview', 'Bootstrap', 'Audit', 'Approvals'],
    }),

    amendPlan: build.mutation<{ reopened_count: number; results: PlanSubmission[] }, { quarter_id: number; office_id?: number; reason?: string }>({
      query: (body) => ({ url: '/api/plan/submissions/amend/', method: 'POST', body }),
      invalidatesTags: ['Plan', 'Weeks', 'Overview', 'Bootstrap', 'Audit', 'Approvals'],
    }),

    decidePlanSubmission: build.mutation<
      PlanSubmission,
      { id: number; decision: 'APPROVE' | 'REJECT'; note?: string }
    >({
      query: ({ id, ...body }) => ({
        url: `/api/plan/submissions/${id}/decision/`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Plan', 'Approvals', 'Audit'],
    }),

    /* ---- Approvals ------------------------------------------------------ */

    listApprovals: build.query<ApprovalList, ApprovalQuery | void>({
      query: (params) => {
        const p = (params || {}) as Partial<ApprovalQuery>
        return {
          url: '/api/approvals/',
          params: compact({
            status: p.status ?? 'ALL',
            office: p.office,
            week: p.week,
            limit: p.limit,
            offset: p.offset,
          }),
        }
      },
      responseSchema: wire(approvalListSchema),
      providesTags: ['Approvals'],
    }),

    decideApproval: build.mutation<ApprovalItem, DecisionInput & { id: number }>({
      query: ({ id, ...body }) => ({ url: `/api/approvals/${id}/decision/`, method: 'POST', body }),
      responseSchema: wire(approvalSchema),
      invalidatesTags: ['Approvals', 'Plan', 'Overview', 'Audit'],
    }),

    /* ---- Reports -------------------------------------------------------- */

    overview: build.query<OverviewPayload, OverviewQuery | void>({
      query: (params) => {
        const p = (params || {}) as Partial<OverviewQuery>
        return {
          url: '/api/reports/overview/',
          params: compact({ office: p.office, cluster: p.cluster }),
        }
      },
      responseSchema: wire(overviewSchema),
      providesTags: ['Overview'],
    }),

    getReportAnalytics: build.query<
      ReportAnalyticsResponse,
      {
        level?: 'overall' | 'cluster' | 'office'
        cluster?: number
        office?: number
        woreda?: number
        quarter?: number
        start?: string
        end?: string
        include_ai?: boolean
      } | void
    >({
      query: (params) => {
        const p = (params || {}) as Record<string, unknown>
        return {
          url: '/api/reports/analytics/',
          params: compact({
            level: p.level as string | undefined,
            cluster: p.cluster as number | undefined,
            office: p.office as number | undefined,
            woreda: p.woreda as number | undefined,
            quarter: p.quarter as number | undefined,
            start: p.start as string | undefined,
            end: p.end as string | undefined,
            include_ai: p.include_ai ? '1' : undefined,
          }),
        }
      },
      responseSchema: wire(reportAnalyticsSchema),
      providesTags: ['Analytics', 'Plan', 'Overview'],
    }),

    generateAiInsights: build.mutation<
      {
        ai_insights: ReportAnalyticsResponse['ai_insights']
        forecast: ReportAnalyticsResponse['forecast']
        underperforming: ReportAnalyticsResponse['underperforming']
      },
      { level?: 'overall' | 'cluster' | 'office'; cluster?: number; office?: number; woreda?: number; quarter?: number }
    >({
      query: (body) => ({ url: '/api/reports/ai-insights/', method: 'POST', body }),
    }),

    listWoredas: build.query<
      WoredaListResponse,
      { office?: number; cluster?: number; search?: string; limit?: number; offset?: number } | void
    >({
      query: (params) => {
        const p = (params || {}) as { office?: number; cluster?: number; search?: string; limit?: number; offset?: number }
        return {
          url: '/api/woredas/',
          params: compact({
            office: p.office,
            cluster: p.cluster,
            search: p.search,
            limit: p.limit,
            offset: p.offset,
          }),
        }
      },
      responseSchema: wire(woredaListSchema),
      providesTags: ['Woredas'],
    }),

    createWoreda: build.mutation<WoredaItem, WoredaInput>({
      query: (body) => ({ url: '/api/woredas/', method: 'POST', body }),
      argSchema: wire(woredaInputSchema),
      responseSchema: wire(woredaItemSchema),
      invalidatesTags: ['Woredas', 'Bootstrap', 'Analytics'],
    }),

    updateWoreda: build.mutation<WoredaItem, Partial<WoredaInput> & { id: number }>({
      query: ({ id, ...body }) => ({ url: `/api/woredas/${id}/`, method: 'PATCH', body }),
      responseSchema: wire(woredaItemSchema),
      invalidatesTags: ['Woredas', 'Bootstrap', 'Plan', 'Analytics'],
    }),

    deleteWoreda: build.mutation<Deleted, number>({
      query: (id) => ({ url: `/api/woredas/${id}/`, method: 'DELETE' }),
      responseSchema: wire(deletedSchema),
      invalidatesTags: ['Woredas', 'Bootstrap', 'Analytics'],
    }),

    batchCreateWoredas: build.mutation<
      { created: number; results: WoredaItem[] },
      { office_id: number; items: Array<{ name: string; name_am?: string; code?: string }> }
    >({
      query: (body) => ({ url: '/api/woredas/batch/', method: 'POST', body }),
      invalidatesTags: ['Woredas', 'Bootstrap', 'Analytics'],
    }),

    syncWoredaMapping: build.mutation<
      { office_id: number; count: number; results: WoredaItem[] },
      { office_id: number; codes: string[] }
    >({
      query: (body) => ({ url: '/api/woredas/sync-mapping/', method: 'POST', body }),
      invalidatesTags: ['Woredas', 'Bootstrap', 'Plan', 'Analytics'],
    }),

    saveWoredaEntries: build.mutation<
      { saved: number; ids: number[] },
      {
        items: Array<{
          action_id: number
          woreda_id: number
          week_id: number
          planned_value?: number
          actual_value?: number
          variance_remark?: string
        }>
      }
    >({
      query: (body) => ({ url: '/api/woredas/entries/bulk/', method: 'POST', body }),
      invalidatesTags: ['Bootstrap', 'Plan', 'Overview', 'Analytics', 'Audit'],
    }),

    exportReport: build.query<Blob, ExportQuery | void>({
      query: (params) => {
        const p = (params || {}) as Partial<ExportQuery>
        let start = p.start
        let end = p.end
        if (start && end && start > end) {
          const temp = start
          start = end
          end = temp
        }
        return {
          url: '/api/reports/export/',
          params: compact({
            office: p.office,
            cluster: p.cluster,
            subcity: p.subcity,
            woreda: p.woreda,
            level: p.level,
            sections: p.sections,
            workbook: p.workbook,
            include_ai: p.include_ai,
            search: p.search,
            start,
            end,
            status: p.status,
            type: p.type,
            lang: p.lang,
          }),
          responseHandler: async (response) => {
            if (!response.ok) {
              const text = await response.text()
              try {
                const json = JSON.parse(text)
                throw new Error(json.detail || 'Export failed')
              } catch (err: any) {
                throw new Error(err.message || text || 'Export failed')
              }
            }
            return response.blob()
          },
          cache: 'no-store',
        }
      },
    }),

thresholds: build.query<Thresholds, void>({
      query: () => '/api/reports/thresholds/',
      responseSchema: wire(thresholdSchema),
      providesTags: ['Thresholds'],
    }),

saveThresholds: build.mutation<Thresholds, ThresholdInput>({
      query: (body) => ({ url: '/api/reports/thresholds/', method: 'PUT', body }),
      argSchema: wire(thresholdInputSchema),
      responseSchema: wire(thresholdSchema),
      invalidatesTags: ['Thresholds', 'Overview'],
    }),

    /* ---- Roles and people ----------------------------------------------- */

    listRoles: build.query<RoleDefinition[], void>({
      query: () => '/api/roles/',
      responseSchema: wire(z.array(roleDefinitionSchema)),
      providesTags: ['Roles'],
    }),

    createRole: build.mutation<RoleDefinition, RoleDraft>({
      query: (body) => ({ url: '/api/roles/', method: 'POST', body }),
      argSchema: wire(roleInputSchema),
      responseSchema: wire(roleDefinitionSchema),
      invalidatesTags: ['Roles', 'Bootstrap', 'Audit'],
    }),

    updateRole: build.mutation<RoleDefinition, { id: number; patch: RolePatch }>({
      query: ({ id, patch }) => ({ url: `/api/roles/${id}/`, method: 'PATCH', body: patch }),
      argSchema: wire(z.object({ id: z.number(), patch: rolePatchSchema })),
      responseSchema: wire(roleDefinitionSchema),
      invalidatesTags: ['Roles', 'Bootstrap', 'Audit'],
    }),

    deleteRole: build.mutation<Deleted, number>({
      query: (id) => ({ url: `/api/roles/${id}/`, method: 'DELETE' }),
      responseSchema: wire(deletedSchema),
      invalidatesTags: ['Roles', 'Users', 'Bootstrap', 'Audit'],
    }),

    saveRoleRules: build.mutation<Saved, RoleRulesInput & { roleId: number }>({
      query: ({ roleId, rules }) => ({ url: `/api/roles/${roleId}/permissions/`, method: 'PUT', body: { rules } }),
      argSchema: wire(z.intersection(roleRulesInputSchema, z.object({ roleId: z.number() }))),
      responseSchema: wire(savedSchema),
      invalidatesTags: ['Roles', 'Users', 'Bootstrap', 'Audit'],
    }),

    listUsers: build.query<UserList, UserQuery | void>({
      query: (params) => ({
        url: '/api/users/',
        params: params
          ? {
              search: params.search,
              role: params.role,
              office: params.office,
              subcity: params.subcity,
              status: params.status,
              limit: params.limit,
              offset: params.offset,
            }
          : undefined,
      }),
      responseSchema: wire(userListSchema),
      providesTags: ['Users'],
    }),

    createUser: build.mutation<WorkspaceUser, UserDraft>({
      query: (body) => ({ url: '/api/users/', method: 'POST', body }),
      argSchema: wire(userInputSchema),
      responseSchema: wire(workspaceUserSchema),
      invalidatesTags: ['Users', 'Roles', 'Bootstrap', 'Audit'],
    }),

    updateUser: build.mutation<WorkspaceUser, { id: number; patch: UserPatch }>({
      query: ({ id, patch }) => ({ url: `/api/users/${id}/`, method: 'PATCH', body: patch }),
      argSchema: wire(z.object({ id: z.number(), patch: userPatchSchema })),
      responseSchema: wire(workspaceUserSchema),
      invalidatesTags: ['Users', 'Roles', 'Bootstrap', 'Audit'],
    }),

    deleteUser: build.mutation<Deleted, number>({
      query: (id) => ({ url: `/api/users/${id}/`, method: 'DELETE' }),
      responseSchema: wire(deletedSchema),
      invalidatesTags: ['Users', 'Roles', 'Bootstrap', 'Audit'],
    }),

    /** Clear the wait after too many wrong passwords. Needs ROLE_PERMISSION.UNLOCK. */
    unlockUser: build.mutation<WorkspaceUser, number>({
      query: (id) => ({ url: `/api/users/${id}/unlock/`, method: 'POST' }),
      responseSchema: wire(workspaceUserSchema),
      invalidatesTags: ['Users', 'Bootstrap', 'Audit'],
    }),

    saveAssignments: build.mutation<Saved, AssignmentsInput & { userId: number }>({
      query: ({ userId, assignments }) => ({
        url: `/api/users/${userId}/assignments/`,
        method: 'PUT',
        body: { assignments },
      }),
      argSchema: wire(z.intersection(assignmentsInputSchema, z.object({ userId: z.number() }))),
      responseSchema: wire(savedSchema),
      invalidatesTags: ['Users', 'Bootstrap', 'Audit'],
    }),

    /* ---- Organization structure ---------------------------------------- */

    listSubCities: build.query<{ count: number; results: SubCityInfo[] }, void>({
      query: () => '/api/subcities/',
      responseSchema: wire(countSchema(subCitySchema)),
      providesTags: ['SubCities', 'Bootstrap'],
    }),

    createSubCity: build.mutation<SubCityInfo, SubCityDraft>({
      query: (body) => ({ url: '/api/subcities/', method: 'POST', body }),
      argSchema: wire(subCityInputSchema),
      responseSchema: wire(subCitySchema),
      invalidatesTags: ['SubCities', 'Clusters', 'Bootstrap', 'Audit'],
    }),

    updateSubCity: build.mutation<SubCityInfo, { id: number; patch: Partial<SubCityDraft> }>({
      query: ({ id, patch }) => ({ url: `/api/subcities/${id}/`, method: 'PATCH', body: patch }),
      argSchema: wire(z.object({ id: z.number(), patch: subCityInputSchema.partial() })),
      responseSchema: wire(subCitySchema),
      invalidatesTags: ['SubCities', 'Clusters', 'Bootstrap', 'Audit'],
    }),

    deleteSubCity: build.mutation<Deleted, number>({
      query: (id) => ({ url: `/api/subcities/${id}/`, method: 'DELETE' }),
      responseSchema: wire(deletedSchema),
      invalidatesTags: ['SubCities', 'Clusters', 'Bootstrap', 'Audit'],
    }),

    listClusters: build.query<{ count: number; results: ClusterSummary[] }, { subcity?: number | 'all' } | void>({
      query: (params) => {
        const p = (params || {}) as { subcity?: number | 'all' }
        return { url: '/api/clusters/', params: compact({ subcity: p.subcity }) }
      },
      responseSchema: wire(countSchema(clusterSummarySchema)),
      providesTags: ['Clusters'],
    }),

    createCluster: build.mutation<ClusterSummary, ClusterDraft>({
      query: (body) => ({ url: '/api/clusters/', method: 'POST', body }),
      argSchema: wire(clusterInputSchema),
      responseSchema: wire(clusterSummarySchema),
      invalidatesTags: ['Clusters', 'Bootstrap', 'Plan', 'Overview', 'Audit'],
    }),

    updateCluster: build.mutation<ClusterSummary, { id: number; patch: Partial<ClusterDraft> }>({
      query: ({ id, patch }) => ({ url: `/api/clusters/${id}/`, method: 'PATCH', body: patch }),
      argSchema: wire(z.object({ id: z.number(), patch: clusterInputSchema.partial() })),
      responseSchema: wire(clusterSummarySchema),
      invalidatesTags: ['Clusters', 'Bootstrap', 'Plan', 'Overview', 'Audit'],
    }),

    deleteCluster: build.mutation<Deleted, number>({
      query: (id) => ({ url: `/api/clusters/${id}/`, method: 'DELETE' }),
      responseSchema: wire(deletedSchema),
      invalidatesTags: ['Clusters', 'Bootstrap', 'Plan', 'Overview', 'Audit'],
    }),

    listOffices: build.query<{ count: number; results: OfficeSummary[] }, { cluster?: number | 'all' } | void>({
      query: (params) => {
        const p = (params || {}) as { cluster?: number | 'all' }
        return { url: '/api/offices/', params: compact({ cluster: p.cluster }) }
      },
      responseSchema: wire(countSchema(officeSummarySchema)),
      providesTags: ['Offices'],
    }),

    createOffice: build.mutation<OfficeSummary, OfficeDraft>({
      query: (body) => ({ url: '/api/offices/', method: 'POST', body }),
      argSchema: wire(officeInputSchema),
      responseSchema: wire(officeSummarySchema),
      invalidatesTags: ['Offices', 'Clusters', 'Bootstrap', 'Plan', 'Overview', 'Audit'],
    }),

    updateOffice: build.mutation<OfficeSummary, { id: number; patch: Partial<OfficeDraft> }>({
      query: ({ id, patch }) => ({ url: `/api/offices/${id}/`, method: 'PATCH', body: patch }),
      argSchema: wire(z.object({ id: z.number(), patch: officeInputSchema.partial() })),
      responseSchema: wire(officeSummarySchema),
      invalidatesTags: ['Offices', 'Clusters', 'Bootstrap', 'Plan', 'Overview', 'Audit'],
    }),

    deleteOffice: build.mutation<Deleted, { id: number; force?: boolean }>({
      query: ({ id, force }) => ({ url: `/api/offices/${id}/`, method: 'DELETE', params: force ? { force: 1 } : undefined }),
      responseSchema: wire(deletedSchema),
      invalidatesTags: ['Offices', 'Clusters', 'Bootstrap', 'Plan', 'Overview', 'Audit'],
    }),

    /* ---- Metrics and jobs to do ----------------------------------------- */

    listUnits: build.query<{ count: number; results: MetricUnit[] }, void>({
      query: () => '/api/units/',
      responseSchema: wire(countSchema(metricUnitSchema)),
      providesTags: ['Units'],
    }),

    createUnit: build.mutation<MetricUnit, MetricDraft>({
      query: (body) => ({ url: '/api/units/', method: 'POST', body }),
      argSchema: wire(metricInputSchema),
      responseSchema: wire(metricUnitSchema),
      invalidatesTags: ['Units', 'Bootstrap', 'Audit'],
    }),

    updateUnit: build.mutation<MetricUnit, { id: number; patch: Partial<MetricDraft> }>({
      query: ({ id, patch }) => ({ url: `/api/units/${id}/`, method: 'PATCH', body: patch }),
      argSchema: wire(z.object({ id: z.number(), patch: metricInputSchema.partial() })),
      responseSchema: wire(metricUnitSchema),
      invalidatesTags: ['Units', 'Bootstrap', 'Plan', 'Audit'],
    }),

    deleteUnit: build.mutation<Deleted, number>({
      query: (id) => ({ url: `/api/units/${id}/`, method: 'DELETE' }),
      responseSchema: wire(deletedSchema),
      invalidatesTags: ['Units', 'Bootstrap', 'Audit'],
    }),

    createAction: build.mutation<CreatedAction, ActionDraft>({
      query: (body) => ({ url: '/api/actions/create/', method: 'POST', body }),
      argSchema: wire(actionInputSchema),
      responseSchema: wire(createdActionSchema),
      invalidatesTags: ['Plan', 'Bootstrap', 'Woredas', 'Overview', 'Analytics', 'Audit'],
    }),

    updateAction: build.mutation<Partial<ActionRow>, { id: number; patch: ActionPatch }>({
      query: ({ id, patch }) => ({ url: `/api/actions/${id}/`, method: 'PATCH', body: patch }),
      argSchema: wire(z.object({ id: z.number(), patch: actionPatchSchema })),
      responseSchema: wire(actionRowSchema.partial()),
      invalidatesTags: ['Plan', 'Bootstrap', 'Woredas', 'Overview', 'Analytics', 'Audit'],
    }),

    deleteAction: build.mutation<Deleted, { id: number; force?: boolean }>({
      query: ({ id, force }) => ({ url: `/api/actions/${id}/`, method: 'DELETE', params: force ? { force: 1 } : undefined }),
      responseSchema: wire(deletedSchema),
      invalidatesTags: ['Plan', 'Bootstrap', 'Woredas', 'Overview', 'Analytics', 'Audit'],
    }),

    listGoals: build.query<GoalSummary[], { office?: number | 'all'; cluster?: number | 'all'; quarter?: number } | void>({
      query: (params) => {
        const p = (params || {}) as { office?: number | 'all'; cluster?: number | 'all'; quarter?: number }
        return { url: '/api/goals/', params: compact({ office: p.office, cluster: p.cluster, quarter: p.quarter }) }
      },
      responseSchema: wire(z.array(goalSummarySchema)),
      providesTags: ['Goals', 'Plan'],
    }),

    migrateQuarterPlan: build.mutation<
      { target_quarter_id: number; source_quarter_id: number; migrated_goals: number; migrated_actions: number },
      { target_quarter_id: number; source_quarter_id?: number; action_ids?: number[] }
    >({
      query: (body) => ({ url: '/api/plan/migrate-quarter/', method: 'POST', body }),
      invalidatesTags: ['Plan', 'Goals', 'Bootstrap', 'Overview', 'Analytics', 'Audit'],
    }),

    createGoal: build.mutation<GoalSummary, GoalDraft>({
      query: (body) => ({ url: '/api/goals/', method: 'POST', body }),
      argSchema: wire(goalInputSchema),
      responseSchema: wire(goalSummarySchema),
      invalidatesTags: ['Goals', 'Plan', 'Overview', 'Audit'],
    }),

    updateGoal: build.mutation<GoalSummary, { id: number; patch: GoalPatch }>({
      query: ({ id, patch }) => ({ url: `/api/goals/${id}/`, method: 'PATCH', body: patch }),
      argSchema: wire(z.object({ id: z.number(), patch: goalPatchSchema })),
      responseSchema: wire(goalSummarySchema),
      invalidatesTags: ['Goals', 'Plan', 'Overview', 'Audit'],
    }),

    deleteGoal: build.mutation<Deleted, { id: number; force?: boolean }>({
      query: ({ id, force }) => ({ url: `/api/goals/${id}/`, method: 'DELETE', params: force ? { force: 1 } : undefined }),
      responseSchema: wire(deletedSchema),
      invalidatesTags: ['Goals', 'Plan', 'Overview', 'Audit'],
    }),

    /* ---- Language registry ---------------------------------------------- */

    listLanguages: build.query<LanguageList, { all?: boolean } | void>({
      query: (params) => {
        const p = (params || {}) as { all?: boolean }
        return { url: '/api/languages/', params: p?.all ? { all: 1 } : undefined }
      },
      responseSchema: wire(languageListSchema),
      providesTags: ['Languages', 'Bootstrap'],
    }),

    createLanguage: build.mutation<LanguageResults, LanguageInput>({
      query: (body) => ({ url: '/api/languages/', method: 'POST', body }),
      argSchema: wire(languageInputSchema),
      responseSchema: wire(languageResultsSchema),
      invalidatesTags: ['Languages', 'Bootstrap'],
    }),

    updateLanguage: build.mutation<LanguageResults, LanguagePatchInput>({
      query: ({ code, ...patch }) => ({ url: '/api/languages/', method: 'PATCH', body: { code, ...patch } }),
      argSchema: wire(languagePatchInputSchema),
      responseSchema: wire(languageResultsSchema),
      invalidatesTags: ['Languages', 'Bootstrap', 'Plan', 'Approvals', 'Overview'],
    }),

    saveTranslation: build.mutation<
      z.infer<typeof translationSavedSchema>,
      TranslationInput
    >({
      query: (body) => ({ url: '/api/translations/', method: 'POST', body }),
      argSchema: wire(translationInputSchema),
      responseSchema: wire(translationSavedSchema),
      invalidatesTags: ['Languages', 'Bootstrap', 'Plan', 'Approvals', 'Overview', 'Goals'],
    }),

    /**
     * The interface key inventory — one row per English label the screens use.
     * `translations` carries every language's copy, so the Languages tab edits
     * interface text exactly like it edits a cluster name.
     */
    listUiStrings: build.query<UiStringList, { search?: string } | void>({
      query: (params) => {
        const p = (params || {}) as { search?: string }
        return { url: '/api/ui-strings/', params: compact({ search: p.search }) }
      },
      responseSchema: wire(uiStringListSchema),
      providesTags: ['Languages', 'Bootstrap'],
    }),

    /* ---- Audit trail ---------------------------------------------------- */

    listAudit: build.query<AuditResponse, AuditQuery>({
      query: (params) => ({ url: '/api/audit/', params: compact({ ...params }) }),
      argSchema: wire(auditQuerySchema),
      responseSchema: wire(auditResponseSchema),
      providesTags: ['Audit'],
    }),

    /* ---- AI Localization ------------------------------------------------ */

    localizeText: build.mutation<AiLocalizeResponse, AiLocalizeInput>({
      query: (body) => ({
        url: '/api/ai/localize/',
        method: 'POST',
        body,
      }),
      argSchema: wire(aiLocalizeInputSchema),
      responseSchema: wire(aiLocalizeResponseSchema),
    }),

    batchLocalize: build.mutation<AiBatchLocalizeResponse, AiBatchLocalizeInput>({
      query: (body) => ({
        url: '/api/ai/batch-localize/',
        method: 'POST',
        body,
      }),
      argSchema: wire(aiBatchLocalizeInputSchema),
      responseSchema: wire(aiBatchLocalizeResponseSchema),
    }),

    applyTranslations: build.mutation<AiApplyTranslationsResponse, AiApplyTranslationsInput>({
      query: (body) => ({
        url: '/api/ai/apply-translations/',
        method: 'POST',
        body,
      }),
      argSchema: wire(aiApplyTranslationsInputSchema),
      responseSchema: wire(aiApplyTranslationsResponseSchema),
      invalidatesTags: ['Languages', 'Bootstrap', 'Plan', 'Approvals', 'Overview', 'Goals'],
    }),
  }),
})

export const {
  useLoginMutation,
  useRefreshSessionMutation,
  useLogoutMutation,
  useRecordActivityMutation,
  useMeQuery,
  useBootstrapQuery,
  usePlanningCalendarQuery,
  useCreateQuarterMutation,
  useActivateQuarterMutation,
  useOpenFiscalYearMutation,
  usePlanningSettingsQuery,
  useSavePlanningSettingsMutation,
  useImportPlanExcelMutation,
  useImportPlanPreviousQuarterMutation,
  useImportHistoricalQuarterMutation,
  usePreviewHistoricalQuarterMutation,
  useHarmonizeHistoricalDataMutation,
  useHistoricalQuarterSummariesQuery,
  usePlanSubmissionsQuery,
  useSubmitPlanMutation,
  useAmendPlanMutation,
  useDecidePlanSubmissionMutation,
  useListActionsQuery,
  useSaveActualsMutation,
  useSubmitWeekMutation,
  useListApprovalsQuery,
  useDecideApprovalMutation,
  useOverviewQuery,
  useGetReportAnalyticsQuery,
  useGenerateAiInsightsMutation,
  useLazyExportReportQuery,
  useListWoredasQuery,
  useCreateWoredaMutation,
  useUpdateWoredaMutation,
  useDeleteWoredaMutation,
  useBatchCreateWoredasMutation,
  useSyncWoredaMappingMutation,
  useSaveWoredaEntriesMutation,
  useThresholdsQuery,
  useSaveThresholdsMutation,
  useListRolesQuery,
  useCreateRoleMutation,
  useUpdateRoleMutation,
  useDeleteRoleMutation,
  useSaveRoleRulesMutation,
  useListUsersQuery,
  useCreateUserMutation,
  useUpdateUserMutation,
  useDeleteUserMutation,
  useUnlockUserMutation,
  useSaveAssignmentsMutation,
  useListSubCitiesQuery,
  useCreateSubCityMutation,
  useUpdateSubCityMutation,
  useDeleteSubCityMutation,
  useListClustersQuery,
  useCreateClusterMutation,
  useUpdateClusterMutation,
  useDeleteClusterMutation,
  useListOfficesQuery,
  useCreateOfficeMutation,
  useUpdateOfficeMutation,
  useDeleteOfficeMutation,
  useListUnitsQuery,
  useCreateUnitMutation,
  useUpdateUnitMutation,
  useDeleteUnitMutation,
  useCreateActionMutation,
  useUpdateActionMutation,
  useDeleteActionMutation,
  useListGoalsQuery,
  useMigrateQuarterPlanMutation,
  useCreateGoalMutation,
  useUpdateGoalMutation,
  useDeleteGoalMutation,
  useListAuditQuery,
  useListWeeksQuery,
  useUpdateWeekMutation,
  useListLanguagesQuery,
  useCreateLanguageMutation,
  useUpdateLanguageMutation,
  useSaveTranslationMutation,
  useListUiStringsQuery,
  useLocalizeTextMutation,
  useBatchLocalizeMutation,
  useApplyTranslationsMutation,
} = hadafApi
