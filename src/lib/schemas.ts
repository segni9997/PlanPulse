/**
 * The contract between this UI and the Django API, expressed in Zod.
 *
 * Every response is parsed before it reaches a component, so a serializer drift
 * fails loudly at the boundary instead of rendering `undefined` deep in a table.
 * Every mutation body is parsed too, which keeps validation identical on both
 * sides of the wire.
 */

import { z } from 'zod'

/* ---- Enumerations -------------------------------------------------------- */

export const scopeSchema = z.enum(['ALL_CLUSTERS', 'ALL_OFFICES', 'OWN_CLUSTER', 'OWN_OFFICE'])
export type ScopeKey = z.infer<typeof scopeSchema>

export const approvalStatusSchema = z.enum(['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED'])
export type ApprovalStatus = z.infer<typeof approvalStatusSchema>

export const weekCellStatusSchema = z.enum(['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'EMPTY'])
export type WeekCellStatus = z.infer<typeof weekCellStatusSchema>

export const weekStateSchema = z.enum(['open', 'closed', 'upcoming'])
export type WeekState = z.infer<typeof weekStateSchema>

export const jobStatusSchema = z.enum(['ON_TRACK', 'AT_RISK', 'LAGGING'])
export type JobStatus = z.infer<typeof jobStatusSchema>

export const aggregationSchema = z.enum(['SUM', 'LATEST'])
export type Aggregation = z.infer<typeof aggregationSchema>

export const capabilityMapSchema = z.record(z.string(), z.record(z.string(), scopeSchema))
export type CapabilityMap = z.infer<typeof capabilityMapSchema>

/* ---- Session and bootstrap ----------------------------------------------- */

export const tenantSchema = z.object({
  id: z.number(),
  name: z.string(),
  locale: z.string(),
  timezone: z.string(),
})
export type Tenant = z.infer<typeof tenantSchema>

export const sessionUserSchema = z.object({
  id: z.number(),
  username: z.string(),
  name: z.string(),
  initials: z.string(),
  email: z.string(),
  is_staff: z.boolean(),
  is_superuser: z.boolean(),
  language: z.string(),
  tenant_id: z.number().nullable(),
  /** The SaaS container this account is pinned to; null = tenant-wide. */
  subcity_id: z.number().nullable().default(null),
  subcity: z.string().nullable().default(null),
  office_id: z.number().nullable(),
  office: z.string().nullable(),
  roles: z.array(z.string()),
  capabilities: capabilityMapSchema,
  read_scope: z.record(z.string(), scopeSchema),
  scope: z.object({ all_access: z.boolean(), office_count: z.number().nullable() }),
})
export type SessionUser = z.infer<typeof sessionUserSchema>

/** Per-language copy for one row: `{ om: { name: '…' }, am: { name: '…' } }`. */
export const translationsSchema = z.record(z.string(), z.record(z.string(), z.string())).default({})
export type Translations = z.infer<typeof translationsSchema>

/**
 * The top container of the SaaS layout: one sub-city owns many clusters and
 * pins its own team. Everything below it keeps the familiar shape.
 */
export const subCitySchema = z.object({
  id: z.number(),
  name: z.string(),
  name_am: z.string().default(''),
  code: z.string().default(''),
  color: z.string().default('blue'),
  is_active: z.boolean().default(true),
  cluster_count: z.number().default(0),
  translations: translationsSchema,
})
export type SubCityInfo = z.infer<typeof subCitySchema>

export const clusterInfoSchema = z.object({
  id: z.number(),
  name: z.string(),
  name_am: z.string(),
  color: z.string(),
  subcity_id: z.number().nullable().default(null),
  subcity: z.string().nullable().default(null),
  translations: translationsSchema,
})
export type ClusterInfo = z.infer<typeof clusterInfoSchema>

export const officeInfoSchema = z.object({
  id: z.number(),
  name: z.string(),
  name_am: z.string(),
  code: z.string(),
  cluster_id: z.number(),
  subcity_id: z.number().nullable().default(null),
  translations: translationsSchema,
})
export type OfficeInfo = z.infer<typeof officeInfoSchema>

export const weekInfoSchema = z.object({
  id: z.number(),
  sequence: z.number(),
  month_id: z.number(),
  month: z.string(),
  month_am: z.string().default(''),
  month_translations: translationsSchema,
  month_week: z.number(),
  starts_on: z.string(),
  ends_on: z.string(),
  deadline: z.string().nullable(),
  state: weekStateSchema,
  is_closed: z.boolean(),
  is_locked: z.boolean().default(false),
})
export type WeekInfo = z.infer<typeof weekInfoSchema>

/** One row of the reporting calendar, as the week manager sees it. */
export const weekAdminSchema = z.object({
  id: z.number(),
  sequence: z.number(),
  month_id: z.number().optional(),
  month: z.string(),
  month_week: z.number(),
  starts_on: z.string(),
  ends_on: z.string(),
  deadline: z.string().nullable(),
  state: weekStateSchema,
  is_closed: z.boolean(),
  is_locked: z.boolean(),
  actual_count: z.number(),
})
export type WeekAdmin = z.infer<typeof weekAdminSchema>

export const weekListSchema = z.object({
  quarter: z.object({ id: z.number(), label: z.string(), start_date: z.string(), end_date: z.string() }),
  today: z.string(),
  can_manage: z.boolean(),
  weeks: z.array(weekAdminSchema),
})
export type WeekList = z.infer<typeof weekListSchema>

export const weekPatchSchema = z.object({
  starts_on: z.string().optional(),
  ends_on: z.string().optional(),
  deadline: z.string().nullable().optional(),
  is_closed: z.boolean().optional(),
  is_locked: z.boolean().optional(),
})
export type WeekPatch = z.infer<typeof weekPatchSchema>

export const monthInfoSchema = z.object({
  id: z.number(),
  name: z.string(),
  name_am: z.string(),
  sequence: z.number(),
  translations: translationsSchema,
})
export type MonthInfo = z.infer<typeof monthInfoSchema>

/* ---- Fiscal calendar: years, quarters and the rules they follow ---------- */

export const quarterStateSchema = z.enum(['past', 'current', 'upcoming'])
export type QuarterState = z.infer<typeof quarterStateSchema>

export const calendarMonthSchema = z.object({
  id: z.number(),
  name: z.string(),
  name_am: z.string(),
})
export type CalendarMonth = z.infer<typeof calendarMonthSchema>

/** One quarter as the calendar screen shows it: dates, weeks and where it sits. */
export const calendarQuarterSchema = z.object({
  id: z.number(),
  sequence: z.number(),
  label: z.string(),
  cycle_label: z.string(),
  start_date: z.string(),
  end_date: z.string(),
  weeks: z.number(),
  current_week: z.number(),
  // `is_active` is the quarter the calendar is in today, resolved from the dates;
  // `is_pinned` is a manual "report on this early" that lapses when it ends.
  is_active: z.boolean(),
  is_pinned: z.boolean().optional(),
  state: quarterStateSchema,
  months: z.array(calendarMonthSchema),
})
export type CalendarQuarter = z.infer<typeof calendarQuarterSchema>

export const calendarYearSchema = z.object({
  id: z.number(),
  year: z.number(),
  label: z.string(),
  start_date: z.string(),
  end_date: z.string(),
  is_active: z.boolean(),
  state: quarterStateSchema,
  quarters: z.array(calendarQuarterSchema),
})
export type CalendarYear = z.infer<typeof calendarYearSchema>

/** How this workspace shapes a year, a quarter and a reporting week. */
export const planningSettingsSchema = z.object({
  year_start_month: z.coerce.number(),
  year_start_day: z.coerce.number(),
  quarters_per_year: z.coerce.number(),
  deadline_hour: z.coerce.number(),
  updated_at: z.string().nullable().default(null),
})
export type PlanningSettings = z.infer<typeof planningSettingsSchema>

/** The same four numbers, bounded the way the server bounds them. */
export const planningSettingsInputSchema = z.object({
  year_start_month: z.number().int().min(1).max(12),
  year_start_day: z.number().int().min(1).max(30),
  quarters_per_year: z.number().int().min(1).max(6),
  deadline_hour: z.number().int().min(0).max(23),
})
export type PlanningSettingsInput = z.infer<typeof planningSettingsInputSchema>

export const planningSettingsPayloadSchema = z.object({
  settings: planningSettingsSchema,
  defaults: planningSettingsInputSchema,
  limits: z.record(z.string(), z.array(z.number())),
  months: z.array(z.object({ value: z.number(), name: z.string(), name_am: z.string() })),
})
export type PlanningSettingsPayload = z.infer<typeof planningSettingsPayloadSchema>

/** What the next quarter would look like before it is written. */
export const quarterSuggestionSchema = z.object({
  year: z.number(),
  sequence: z.number(),
  start: z.string(),
  end: z.string(),
  weeks: z.number(),
  months: z.array(z.string()),
})
export type QuarterSuggestion = z.infer<typeof quarterSuggestionSchema>

export const planningCalendarSchema = z.object({
  today: z.string(),
  settings: planningSettingsSchema,
  active_quarter_id: z.number().nullable(),
  suggestion: quarterSuggestionSchema,
  can: z.object({ view: z.boolean(), create: z.boolean(), update: z.boolean(), activate: z.boolean() }),
  years: z.array(calendarYearSchema),
})
export type PlanningCalendar = z.infer<typeof planningCalendarSchema>

/** Every value optional: an empty body asks for the next quarter as suggested. */
export const quarterInputSchema = z.object({
  year: z.number().int().optional(),
  sequence: z.number().int().optional(),
  start: z.string().optional(),
  end: z.string().optional(),
  weeks: z.number().int().optional(),
  months: z.array(z.string()).optional(),
  label: z.string().optional(),
  cycle_label: z.string().optional(),
  activate: z.boolean().optional(),
})
export type QuarterInput = z.infer<typeof quarterInputSchema>

export const yearInputSchema = z.object({ year: z.number().int().optional() })
export type YearInput = z.infer<typeof yearInputSchema>

export const roleInfoSchema = z.object({
  id: z.number(),
  name: z.string(),
  name_am: z.string(),
  initials: z.string(),
  member_count: z.number(),
  // Only a super administrator ever receives a role carrying this flag.
  is_superuser_role: z.boolean().optional(),
  translations: translationsSchema,
})
export type RoleInfo = z.infer<typeof roleInfoSchema>

/**
 * Django publishes `actions` as `{code, label, hint}` objects; the `[code, label]`
 * tuple form is still accepted so the client does not have to be released in
 * lockstep with the server.
 */
export const permissionActionSchema = z
  .union([z.tuple([z.string(), z.string()]), z.looseObject({ code: z.string(), label: z.string(), hint: z.string().optional() })])
  .transform((value) =>
    Array.isArray(value)
      ? { code: value[0], label: value[1], hint: '' }
      : { code: value.code, label: value.label, hint: value.hint ?? '' },
  )
export type PermissionAction = z.infer<typeof permissionActionSchema>

export const permissionResourceSchema = z.object({
  resource: z.string(),
  label: z.string(),
  actions: z.array(permissionActionSchema),
})
export type PermissionResource = z.infer<typeof permissionResourceSchema>

export const metricUnitSchema = z.object({
  id: z.number(),
  code: z.string(),
  label: z.string(),
  symbol: z.string(),
  aggregation: z.string(),
  translations: translationsSchema,
})
export type MetricUnit = z.infer<typeof metricUnitSchema>

export const bootstrapSchema = z.object({
  tenant: tenantSchema,
  user: sessionUserSchema,
  capabilities: capabilityMapSchema,
  read_scope: z.record(z.string(), scopeSchema),
  fiscal_year: z.object({
    id: z.number(),
    label: z.string(),
    year: z.number(),
    start_date: z.string(),
    end_date: z.string(),
  }),
  quarter: z.object({
    id: z.number(),
    label: z.string(),
    cycle_label: z.string(),
    sequence: z.number(),
    start_date: z.string(),
    end_date: z.string(),
    weeks: z.number(),
  }),
  months: z.array(monthInfoSchema),
  weeks: z.array(weekInfoSchema),
  subcities: z.array(subCitySchema).default([]),
  clusters: z.array(clusterInfoSchema),
  offices: z.array(officeInfoSchema),
  woredas: z
    .array(
      z.object({
        id: z.number(),
        name: z.string(),
        name_am: z.string().default(''),
        code: z.string().default(''),
        office_id: z.number(),
        office: z.string().default(''),
        cluster_id: z.number(),
      }),
    )
    .default([]),
  units: z.array(metricUnitSchema),
  roles: z.array(roleInfoSchema),
  permission_catalog: z.array(permissionResourceSchema),
  languages: z
    .array(
      z.object({
        code: z.string(),
        name: z.string(),
        native: z.string(),
        is_default: z.boolean(),
        is_active: z.boolean(),
      }),
    )
    .default([]),
  default_language: z.string().default('en'),
  /** `english key -> {language: text}` for the interface dictionary. */
  ui: z.record(z.string(), z.record(z.string(), z.string())).default({}),
  server_time: z.string(),
})
export type Bootstrap = z.infer<typeof bootstrapSchema>

export const loginResponseSchema = z.object({
  token: z.string().min(1),
  access_token: z.string().optional(),
  expires_in: z.number().optional(),
  idle_timeout_minutes: z.number().optional(),
  session_expires_at: z.string().optional(),
  user: sessionUserSchema,
})
export type LoginResponse = z.infer<typeof loginResponseSchema>

/* ---- Plan grid ----------------------------------------------------------- */

export const weekCellSchema = z.object({
  week_id: z.number(),
  sequence: z.number(),
  actual: z.coerce.number(),
  planned: z.coerce.number().default(0),
  remark: z.string(),
  status: weekCellStatusSchema,
  has_record: z.boolean(),
  state: weekStateSchema,
  is_closed: z.boolean(),
  locked: z.boolean().default(false),
  opens_on: z.string(),
  deadline: z.string().nullable(),
})
export type WeekCell = z.infer<typeof weekCellSchema>

export const actionRowSchema = z.object({
  id: z.number(),
  code: z.string(),
  goal_id: z.number(),
  goal: z.string(),
  goal_am: z.string(),
  vision: z.string().default(''),
  vision_am: z.string().default(''),
  action: z.string(),
  action_am: z.string(),
  office_id: z.number(),
  office: z.string(),
  office_am: z.string(),
  execution_level: z.enum(['OFFICE', 'WOREDA']).default('OFFICE'),
  woreda_id: z.number().nullable().optional(),
  woreda: z.string().default(''),
  woreda_am: z.string().default(''),
  cluster_id: z.number(),
  cluster: z.string(),
  cluster_am: z.string(),
  cluster_color: z.string(),
  target: z.coerce.number(),
  tags: z.string().default(''),
  unit: z.string(),
  unit_code: z.string(),
  status: jobStatusSchema,
  owner: z.string(),
  translations: z.record(z.string(), translationsSchema).default({}),
  weeks: z.array(weekCellSchema),
  has_woreda_breakdown: z.boolean().default(false),
  activated_woreda_ids: z.array(z.number()).default([]),
  woreda_entries: z
    .array(
      z.object({
        woreda_id: z.number(),
        woreda: z.string(),
        woreda_am: z.string().default(''),
        weeks: z.array(
          z.object({
            week_id: z.number(),
            sequence: z.number(),
            planned: z.coerce.number().default(0),
            actual: z.coerce.number().default(0),
            remark: z.string().default(''),
          }),
        ),
      }),
    )
    .default([]),
})
export type ActionRow = z.infer<typeof actionRowSchema>

export const actionListSchema = z.object({
  quarter: z.number(),
  count: z.number(),
  rows: z.array(actionRowSchema),
  current_week: z.number(),
})
export type ActionListResponse = z.infer<typeof actionListSchema>

/* ---- Approvals ----------------------------------------------------------- */

export const approvalSchema = z.object({
  id: z.number(),
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED']),
  submitted_at: z.string(),
  submitted_by: z.string(),
  submitted_by_initials: z.string(),
  decided_at: z.string().nullable(),
  decided_by: z.string(),
  note: z.string(),
  actual_id: z.number(),
  action_id: z.number(),
  action: z.string(),
  action_am: z.string(),
  goal: z.string(),
  goal_am: z.string().default(''),
  week_id: z.number(),
  week_sequence: z.number(),
  week_deadline: z.string(),
  office_id: z.number(),
  office: z.string(),
  office_am: z.string().default(''),
  cluster: z.string(),
  cluster_am: z.string().default(''),
  cluster_color: z.string(),
  unit: z.string(),
  target: z.coerce.number(),
  actual: z.coerce.number(),
  previous: z.coerce.number().nullable(),
  change_pct: z.coerce.number().nullable(),
  remark: z.string(),
  translations: z.record(z.string(), translationsSchema).default({}),
})
export type ApprovalItem = z.infer<typeof approvalSchema>

export const approvalListSchema = z.object({
  count: z.number(),
  results: z.array(approvalSchema),
  limit: z.number().optional(),
  offset: z.number().optional(),
})
export type ApprovalList = z.infer<typeof approvalListSchema>

/* ---- Reports ------------------------------------------------------------- */

export const statusBandSchema = z.enum(['on_track', 'at_risk', 'lagging'])
export type StatusBand = z.infer<typeof statusBandSchema>

/**
 * The tenant's two cut-offs. At or above `green_min` a completion is on track,
 * at or above `amber_min` it is at risk, anything below is lagging. The screen,
 * the tables and the Excel file all read the same numbers.
 */
/** A web colour, always the six-digit form the colour input writes. */
export const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a colour like #14958a.')

export const thresholdSchema = z.object({
  green_min: z.coerce.number(),
  amber_min: z.coerce.number(),
  on_track_color: hexColorSchema.default('#14958a'),
  at_risk_color: hexColorSchema.default('#d98b2b'),
  lagging_color: hexColorSchema.default('#c9453a'),
  updated_at: z.string().nullable().default(null),
})
export type Thresholds = z.infer<typeof thresholdSchema>

export const thresholdInputSchema = z
  .object({
    green_min: z.number().int().min(0).max(100),
    amber_min: z.number().int().min(0).max(100),
    on_track_color: hexColorSchema,
    at_risk_color: hexColorSchema,
    lagging_color: hexColorSchema,
  })
  .refine((value) => value.amber_min < value.green_min, {
    message: 'The on-track cut-off must sit above the at-risk one.',
    path: ['amber_min'],
  })
export type ThresholdInput = z.infer<typeof thresholdInputSchema>

export const overviewSchema = z.object({
  quarter: z.object({
    id: z.number(),
    label: z.string(),
    cycle_label: z.string(),
    fiscal_year: z.string(),
    weeks: z.number(),
    current_week: z.number(),
  }),
  completion: z.coerce.number(),
  ideal_completion: z.coerce.number(),
  active_actions: z.number(),
  active_goals: z.number(),
  weekly_updates: z.number(),
  pending_approvals: z.number(),
  offices: z.number(),
  clusters: z.number(),
  scope: z.enum(['all', 'restricted']),
  goal_states: z.object({ on_track: z.number(), at_risk: z.number(), lagging: z.number() }),
  cluster_progress: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      name_am: z.string(),
      color: z.string(),
      actions: z.number(),
      target: z.coerce.number(),
      actual: z.coerce.number(),
      completion: z.coerce.number(),
      state: z.enum(['on_track', 'at_risk', 'lagging']),
      status: statusBandSchema.optional(),
      translations: translationsSchema,
    }),
  ),
  trend: z.array(z.object({ sequence: z.number(), actual: z.coerce.number(), completion: z.coerce.number() })),
  current_week: z.number(),
  generated_at: z.string(),
  /** Present once the server has read the tenant's cut-offs. */
  thresholds: thresholdSchema.optional(),
})
export type OverviewPayload = z.infer<typeof overviewSchema>

/* ---- Roles, people, audit ------------------------------------------------ */

export const roleRuleSchema = z.object({ resource: z.string(), action: z.string(), scope: scopeSchema })
export type RoleRule = z.infer<typeof roleRuleSchema>

export const roleDefinitionSchema = z.object({
  id: z.number(),
  name: z.string(),
  name_am: z.string(),
  initials: z.string(),
  description: z.string(),
  is_system: z.boolean().optional(),
  // The top role is filtered out for everybody without the superuser flag.
  is_superuser_role: z.boolean().optional(),
  member_count: z.number(),
  translations: translationsSchema,
  // Ownership is authored on the server: a role is only editable by the account
  // that created it, and never by an account that holds it.
  created_by: z
    .object({ id: z.number(), username: z.string(), label: z.string().optional() })
    .nullable()
    .optional(),
  may_manage: z.boolean().optional(),
  manage_block: z.enum(['SELF_ROLE', 'NOT_OWNER', 'NOT_AUTHENTICATED']).nullable().optional(),
  rules: z.array(roleRuleSchema),
})
export type RoleDefinition = z.infer<typeof roleDefinitionSchema>

export const roleInputSchema = z.object({
  name: z.string().min(1, 'Role name is required'),
  name_am: z.string().default(''),
  initials: z.string().default(''),
  description: z.string().default(''),
  rules: z.array(roleRuleSchema).optional(),
})
export type RoleDraft = z.infer<typeof roleInputSchema>

export const rolePatchSchema = z.object({
  name: z.string().min(1).optional(),
  name_am: z.string().optional(),
  initials: z.string().optional(),
  description: z.string().optional(),
})
export type RolePatch = z.infer<typeof rolePatchSchema>

export const userAssignmentSchema = z.object({
  role_id: z.number(),
  role: z.string(),
  office_id: z.number().nullable(),
  cluster_ids: z.array(z.number()),
})
export type UserAssignment = z.infer<typeof userAssignmentSchema>

export const workspaceUserSchema = z.object({
  id: z.number(),
  username: z.string(),
  name: z.string(),
  initials: z.string(),
  email: z.string(),
  is_active: z.boolean(),
  is_superuser: z.boolean(),
  subcity_id: z.number().nullable().default(null),
  subcity: z.string().nullable().default(null),
  office_id: z.number().nullable(),
  office: z.string().nullable(),
  assignments: z.array(userAssignmentSchema),
  last_login: z.string().nullable(),
  /** Wrong-password guard: the count, the wait and whether it is running. */
  failed_attempts: z.number().default(0),
  locked_until: z.string().nullable().default(null),
  is_locked: z.boolean().default(false),
})
export type WorkspaceUser = z.infer<typeof workspaceUserSchema>

/** The paged envelope every list endpoint returns. */
export const userListSchema = z.object({
  count: z.number(),
  limit: z.number(),
  offset: z.number(),
  results: z.array(workspaceUserSchema),
})
export type UserList = z.infer<typeof userListSchema>

export const userQuerySchema = z.object({
  search: z.string().optional(),
  role: z.number().optional(),
  office: z.number().optional(),
  /** Narrow the table to one sub-city container. */
  subcity: z.number().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  limit: z.number().optional(),
  offset: z.number().optional(),
})
export type UserQuery = z.infer<typeof userQuerySchema>

export const userInputSchema = z.object({
  username: z.string().min(2, 'Username is required'),
  password: z.string().min(4, 'Password must be at least 4 characters'),
  name: z.string().optional(),
  email: z.string().email().or(z.literal('')).default(''),
  subcity_id: z.number().nullable().optional(),
  office_id: z.number().nullable().optional(),
  role_id: z.number().nullable().optional(),
  cluster_ids: z.array(z.number()).default([]),
  is_active: z.boolean().default(true),
})
export type UserDraft = z.infer<typeof userInputSchema>

export const userPatchSchema = z.object({
  name: z.string().optional(),
  email: z.string().email().or(z.literal('')).optional(),
  subcity_id: z.number().nullable().optional(),
  office_id: z.number().nullable().optional(),
  is_active: z.boolean().optional(),
  password: z.string().optional(),
  role_id: z.number().nullable().optional(),
  cluster_ids: z.array(z.number()).optional(),
})
export type UserPatch = z.infer<typeof userPatchSchema>

export const auditActorSchema = z.object({ id: z.number(), name: z.string(), initials: z.string() })
export type AuditActor = z.infer<typeof auditActorSchema>

export const auditEntrySchema = z.object({
  id: z.number(),
  action: z.string(),
  resource: z.string(),
  entity_id: z.string(),
  created_at: z.string(),
  actor: auditActorSchema.nullable(),
  payload: z.record(z.string(), z.unknown()),
})
export type AuditEntry = z.infer<typeof auditEntrySchema>

export const auditSummarySchema = z.object({
  total: z.number(),
  today: z.number(),
  by_action: z.array(z.object({ action: z.string(), count: z.number() })),
  by_resource: z.array(z.object({ resource: z.string(), count: z.number() })),
  actors: z.array(z.object({ id: z.number(), name: z.string(), count: z.number() })),
})
export type AuditSummary = z.infer<typeof auditSummarySchema>

export const auditResponseSchema = z.object({
  count: z.number(),
  offset: z.number(),
  limit: z.number(),
  summary: auditSummarySchema,
  results: z.array(auditEntrySchema),
})
export type AuditResponse = z.infer<typeof auditResponseSchema>

/* ---- Organization structure ---------------------------------------------- */

export const clusterSummarySchema = z.object({
  id: z.number(),
  name: z.string(),
  name_am: z.string(),
  color: z.string(),
  sort_order: z.number(),
  subcity_id: z.number().nullable().default(null),
  subcity: z.string().nullable().default(null),
  office_count: z.number(),
})
export type ClusterSummary = z.infer<typeof clusterSummarySchema>

export const officeSummarySchema = z.object({
  id: z.number(),
  name: z.string(),
  name_am: z.string(),
  code: z.string(),
  cluster_id: z.number(),
  cluster: z.string(),
  cluster_color: z.string(),
  subcity_id: z.number().nullable().default(null),
  subcity: z.string().nullable().default(null),
  is_active: z.boolean(),
})
export type OfficeSummary = z.infer<typeof officeSummarySchema>

export const deletedSchema = z.object({ deleted: z.number() })
export type Deleted = z.infer<typeof deletedSchema>

export const savedSchema = z.object({ saved: z.number() })
export type Saved = z.infer<typeof savedSchema>

export const createdActionSchema = z.object({
  id: z.number(),
  code: z.string(),
  goal_id: z.number(),
  goal: z.string(),
  office_id: z.number(),
})
export type CreatedAction = z.infer<typeof createdActionSchema>

/* ---- Inputs: validated before anything leaves the browser ---------------- */

export const loginInputSchema = z.object({
  username: z.string().trim().min(1, 'Enter your username.'),
  password: z.string().min(1, 'Enter your password.'),
})
export type LoginInput = z.infer<typeof loginInputSchema>

export const clusterInputSchema = z.object({
  name: z.string().trim().min(2, 'A cluster needs a name of at least two characters.'),
  name_am: z.string().trim().optional(),
  subcity_id: z.number().optional(),
  color: z.enum(['teal', 'blue', 'amber', 'violet', 'rose']).optional(),
  sort_order: z.number().int().nonnegative().optional(),
})
export type ClusterDraft = z.infer<typeof clusterInputSchema>

export const subCityInputSchema = z.object({
  name: z.string().trim().min(2, 'A sub-city needs a name of at least two characters.'),
  name_am: z.string().trim().optional(),
  code: z
    .string()
    .trim()
    .max(32, 'Keep the code under 32 characters.')
    .optional(),
  color: z.enum(['blue', 'teal', 'amber', 'violet', 'rose']).optional(),
  is_active: z.boolean().optional(),
})
export type SubCityDraft = z.infer<typeof subCityInputSchema>

export const officeInputSchema = z.object({
  name: z.string().trim().min(2, 'An office needs a name of at least two characters.'),
  name_am: z.string().trim().optional(),
  code: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9-]{2,12}$/, 'An office code is 2–12 letters, digits or dashes.')
    .transform((value) => value.toUpperCase())
    .optional(),
  cluster_id: z.number().int().positive('Pick the cluster that owns this office.').optional(),
  is_active: z.boolean().optional(),
})
export type OfficeDraft = z.infer<typeof officeInputSchema>

export const metricInputSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, 'A metric code needs at least two characters.')
    .max(20, 'Keep the metric code under twenty characters.')
    .regex(/^[A-Za-z0-9_]+$/, 'Use letters, digits or underscores for the metric code.')
    .transform((value) => value.toUpperCase()),
  label: z.string().trim().min(2, 'A metric needs a readable label.'),
  symbol: z.string().trim().max(12).optional(),
  aggregation: aggregationSchema.optional(),
})
export type MetricDraft = z.infer<typeof metricInputSchema>

export const actionInputSchema = z.object({
  office_id: z.number().int().positive('Pick the office that owns this job.'),
  execution_level: z.enum(['OFFICE', 'WOREDA']).optional(),
  woreda_id: z.number().int().positive().nullable().optional(),
  woreda_ids: z.array(z.number().int().positive()).optional(),
  woreda_codes: z.array(z.string()).optional(),
  woreda_plans: z.record(z.string(), z.record(z.string(), z.number())).optional(),
  goal_id: z.number().int().positive().optional(),
  goal: z.string().trim().optional(),
  goal_am: z.string().trim().optional(),
  vision: z.string().trim().optional(),
  vision_am: z.string().trim().optional(),
  action: z.string().trim().min(2, 'Describe the job in at least two characters.'),
  action_am: z.string().trim().optional(),
  unit_code: z.string().trim().optional(),
  target: z.coerce.number().nonnegative('A target cannot be negative.').optional(),
  status: jobStatusSchema.optional(),
  quarter_id: z.number().int().positive().optional(),
  weekly_plans: z.union([z.record(z.string(), z.number()), z.array(z.number())]).optional(),
})
export type ActionDraft = z.infer<typeof actionInputSchema>

export const actionPatchSchema = z
  .object({
    execution_level: z.enum(['OFFICE', 'WOREDA']).optional(),
    woreda_id: z.number().int().positive().nullable().optional(),
    woreda_ids: z.array(z.number().int().positive()).optional(),
    woreda_codes: z.array(z.string()).optional(),
    quarter_id: z.number().int().positive().optional(),
    vision: z.string().trim().optional(),
    vision_am: z.string().trim().optional(),
    action: z.string().trim().min(2, 'Describe the job in at least two characters.').optional(),
    action_am: z.string().trim().optional(),
    goal: z.string().trim().min(1, 'A goal needs a title.').optional(),
    goal_am: z.string().trim().optional(),
    unit_code: z.string().trim().optional(),
    target: z.coerce.number().nonnegative('A target cannot be negative.').optional(),
    status: jobStatusSchema.optional(),
  })
  .refine((patch) => Object.keys(patch).length > 0, 'Nothing to update.')
export type ActionPatch = z.infer<typeof actionPatchSchema>

export const goalSummarySchema = z.object({
  id: z.number(),
  code: z.string(),
  title: z.string(),
  title_am: z.string(),
  goal: z.string(),
  goal_am: z.string(),
  status: z.string(),
  office_id: z.number(),
  office: z.string(),
  office_am: z.string().optional().default(''),
  cluster_id: z.number(),
  cluster: z.string(),
  action_count: z.number().default(0),
  translations: translationsSchema,
})
export type GoalSummary = z.infer<typeof goalSummarySchema>

export const goalInputSchema = z.object({
  office_id: z.number().int().positive('Choose an office.'),
  quarter_id: z.number().int().positive().optional(),
  title: z.string().trim().min(2, 'Name the goal.').max(240),
  title_am: z.string().trim().max(240).optional(),
  code: z.string().trim().max(24).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']).optional(),
})
export type GoalDraft = z.infer<typeof goalInputSchema>

export const goalPatchSchema = z
  .object({
    title: z.string().trim().min(2).max(240).optional(),
    goal: z.string().trim().min(2).max(240).optional(),
    title_am: z.string().trim().max(240).optional(),
    goal_am: z.string().trim().max(240).optional(),
    status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']).optional(),
  })
  .refine((patch) => Object.keys(patch).length > 0, 'Nothing to update.')
export type GoalPatch = z.infer<typeof goalPatchSchema>

export const actualBulkInputSchema = z.object({
  items: z
    .array(
      z.object({
        action_id: z.number().int().positive(),
        week_id: z.number().int().positive(),
        actual_value: z.coerce.number().nonnegative('An actual cannot be negative.').optional(),
        planned_value: z.coerce.number().nonnegative('A plan target cannot be negative.').optional(),
        variance_remark: z.string().optional(),
      }),
    )
    .min(1, 'There is nothing to save yet.'),
})
export type ActualBulkInput = z.infer<typeof actualBulkInputSchema>
export type DraftInput = ActualBulkInput['items'][number]

export const submitWeekInputSchema = z.object({ office_id: z.number().int().positive() })
export type SubmitWeekInput = z.infer<typeof submitWeekInputSchema>

export const roleRulesInputSchema = z.object({ rules: z.array(roleRuleSchema) })
export type RoleRulesInput = z.infer<typeof roleRulesInputSchema>

export const assignmentsInputSchema = z.object({
  assignments: z.array(
    z.object({
      role_id: z.number().int().positive(),
      office_id: z.number().int().positive().nullable(),
      cluster_ids: z.array(z.number().int().positive()),
    }),
  ),
})
export type AssignmentsInput = z.infer<typeof assignmentsInputSchema>

export const auditQuerySchema = z.object({
  action: z.string().optional(),
  resource: z.string().optional(),
  actor: z.string().optional(),
  search: z.string().optional(),
  days: z.number().int().nonnegative().optional(),
  limit: z.number().int().positive().max(200).optional(),
  offset: z.number().int().nonnegative().optional(),
})
export type AuditQuery = z.infer<typeof auditQuerySchema>

export const approvalQuerySchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'ALL']).optional(),
  office: z.number().optional(),
  week: z.number().optional(),
  limit: z.number().int().positive().max(200).optional(),
  offset: z.number().int().nonnegative().optional(),
})
export type ApprovalQuery = z.infer<typeof approvalQuerySchema>

export const decisionInputSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
  note: z.string().max(500).optional(),
})
export type DecisionInput = z.infer<typeof decisionInputSchema>

export const exportQuerySchema = z.object({
  office: z.union([z.number(), z.literal('all')]).optional(),
  cluster: z.union([z.number(), z.literal('all')]).optional(),
  subcity: z.union([z.number(), z.literal('all')]).optional(),
  woreda: z.union([z.number(), z.literal('all')]).optional(),
  level: z.enum(['overall', 'cluster', 'office']).optional(),
  sections: z.string().optional(),
  workbook: z.union([z.boolean(), z.string()]).optional(),
  include_ai: z.union([z.boolean(), z.string()]).optional(),
  search: z.string().optional(),
  /** Inclusive week dates; weeks outside the range are dropped from the sheet. */
  start: z.string().optional(),
  end: z.string().optional(),
  status: z.union([statusBandSchema, z.literal('all')]).optional(),
  /** `csv`, `xlsx`, `docx`, `pdf`, `pptx`, `html`. Not named `format`: DRF owns that query parameter. */
  type: z.enum(['csv', 'xlsx', 'docx', 'word', 'pdf', 'pptx', 'ppt', 'html']).optional(),
  lang: z.string().optional(),
})

export const woredaItemSchema = z.object({
  id: z.number(),
  name: z.string(),
  name_am: z.string().default(''),
  code: z.string().default(''),
  office_id: z.number(),
  office: z.string(),
  office_am: z.string().default(''),
  cluster_id: z.number(),
  cluster: z.string(),
  is_active: z.boolean().default(true),
  action_count: z.number().default(0),
  created_at: z.string().nullable().optional(),
  updated_at: z.string().nullable().optional(),
})
export type WoredaItem = z.infer<typeof woredaItemSchema>

export const woredaListSchema = z.object({
  count: z.number(),
  limit: z.number().nullable().optional(),
  offset: z.number().default(0),
  results: z.array(woredaItemSchema),
})
export type WoredaListResponse = z.infer<typeof woredaListSchema>

export const woredaInputSchema = z.object({
  name: z.string().trim().min(1, 'Woreda name is required.'),
  name_am: z.string().trim().optional(),
  code: z.string().trim().optional(),
  office_id: z.number().int().positive().optional(),
  propagate_all: z.boolean().optional(),
  is_active: z.boolean().optional(),
})
export type WoredaInput = z.infer<typeof woredaInputSchema>

export const analyticsBucketSchema = z.object({
  id: z.number(),
  rank: z.number().default(0),
  cluster_rank: z.number().optional(),
  office_rank: z.number().optional(),
  cluster_id: z.number().optional(),
  office_id: z.number().optional(),
  name: z.string(),
  name_am: z.string().default(''),
  actions: z.number(),
  planned: z.number(),
  actual: z.number(),
  achievement_pct: z.number(),
  gap: z.number(),
  status: statusBandSchema,
  office: z.string().optional(),
  office_am: z.string().optional(),
  cluster: z.string().optional(),
  cluster_am: z.string().optional(),
})

export const reportAnalyticsSchema = z.object({
  level: z.enum(['overall', 'cluster', 'office']),
  quarter: z.object({
    id: z.number(),
    label: z.string(),
    cycle_label: z.string().default(''),
    current_week: z.number(),
    total_weeks: z.number(),
    reported_weeks: z.number(),
  }),
  summary: z.object({
    total_activities: z.number(),
    total_planned: z.number(),
    total_actual: z.number(),
    achievement_pct: z.number(),
    status: statusBandSchema,
    gap: z.number(),
    office_level: z.object({
      actions: z.number(),
      planned: z.number(),
      actual: z.number(),
      achievement_pct: z.number(),
    }),
    woreda_level: z.object({
      actions: z.number(),
      planned: z.number(),
      actual: z.number(),
      achievement_pct: z.number(),
    }),
    status_counts: z.object({
      on_track: z.number(),
      at_risk: z.number(),
      lagging: z.number(),
    }),
  }),
  clusters: z.array(analyticsBucketSchema),
  offices: z.array(analyticsBucketSchema),
  goals: z.array(analyticsBucketSchema).default([]),
  woredas: z.array(analyticsBucketSchema),
  trend: z.array(
    z.object({
      sequence: z.number(),
      label: z.string(),
      planned: z.number(),
      actual: z.number(),
      cumulative_planned: z.number(),
      cumulative_actual: z.number(),
      achievement_pct: z.number(),
      has_data: z.boolean(),
    }),
  ),
  forecast: z.object({
    available: z.boolean(),
    reported_weeks: z.number(),
    projected_total: z.number().nullable(),
    projected_achievement_pct: z.number().nullable(),
    message: z.string().nullable(),
    series: z.array(
      z.object({
        label: z.string(),
        actual: z.number().nullable(),
        forecast: z.number().nullable(),
        target_pace: z.number(),
        kind: z.string(),
      }),
    ),
    early_warnings: z.array(z.record(z.string(), z.unknown())),
  }),
  underperforming: z.array(z.record(z.string(), z.unknown())),
  activities: z.array(z.record(z.string(), z.unknown())),
  ai_insights: z.object({
    provider: z.string(),
    executive_summary: z.string(),
    strengths: z.array(z.string()),
    weaknesses: z.array(z.string()),
    gaps: z.array(z.string()),
    recommendations: z.array(z.string()),
  }),
  available_sections: z
    .array(z.object({ id: z.string(), label: z.string(), label_am: z.string() }))
    .default([]),
})
export type ReportAnalyticsResponse = z.infer<typeof reportAnalyticsSchema>

/* ---- Language registry & row translations -------------------------------- */

export const languageInfoSchema = z.object({
  code: z.string(),
  name: z.string(),
  native: z.string(),
  is_default: z.boolean(),
  is_active: z.boolean(),
})
export type LanguageInfo = z.infer<typeof languageInfoSchema>

export const languageListSchema = z.object({
  default: z.string(),
  results: z.array(languageInfoSchema),
})
export type LanguageList = z.infer<typeof languageListSchema>

export const languageResultsSchema = z.object({ results: z.array(languageInfoSchema) })
export type LanguageResults = z.infer<typeof languageResultsSchema>

export const languageInputSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, 'Use a short code such as ti or so.')
    .max(8)
    .regex(/^[a-z-]+$/i, 'Letters and dashes only.'),
  name: z.string().trim().min(2, 'Name the language.').max(64),
  native: z.string().trim().max(64).optional(),
  is_active: z.boolean().optional(),
})
export type LanguageInput = z.infer<typeof languageInputSchema>

export const languagePatchInputSchema = z.object({
  code: z.string().min(2).max(8),
  name: z.string().trim().min(1).max(64).optional(),
  native: z.string().trim().max(64).optional(),
  is_active: z.boolean().optional(),
  is_default: z.boolean().optional(),
})
export type LanguagePatchInput = z.infer<typeof languagePatchInputSchema>

/** The tables whose copy can be translated from the admin screen. */
export const TRANSLATION_ENTITIES = [
  'subcity',
  'cluster',
  'office',
  'goal',
  'action',
  'role',
  'unit',
  'month',
  'ui',
] as const
export type TranslationEntity = (typeof TRANSLATION_ENTITIES)[number]

export const translationInputSchema = z.object({
  entity: z.enum(TRANSLATION_ENTITIES),
  object_id: z.number().int().positive(),
  field: z.string().min(1).max(48),
  language: z.string().min(2).max(8),
  text: z.string().max(255),
})
export type TranslationInput = z.infer<typeof translationInputSchema>

export const translationSavedSchema = z.object({
  entity: z.string(),
  object_id: z.number(),
  field: z.string(),
  language: z.string(),
  text: z.string(),
})

/** One interface label: the English source string plus every stored language. */
export const uiStringSchema = z.object({
  id: z.number(),
  key: z.string(),
  context: z.string().default(''),
  translations: translationsSchema,
})
export type UiString = z.infer<typeof uiStringSchema>

export const uiStringListSchema = z.object({
  count: z.number(),
  results: z.array(uiStringSchema),
})
export type UiStringList = z.infer<typeof uiStringListSchema>
export type ExportQuery = z.infer<typeof exportQuerySchema>

/* ---- AI Localization ---------------------------------------------------- */

export const aiLocalizeInputSchema = z.object({
  text: z.string().min(1, 'Source text is required.'),
  context: z.string().optional(),
  entity: z.string().optional(),
  target_languages: z.array(z.string()).optional(),
})
export type AiLocalizeInput = z.infer<typeof aiLocalizeInputSchema>

export const aiLocalizeResponseSchema = z
  .object({
    detected_source_language: z.string().optional(),
    detected_source: z.string().optional(),
    source_text: z.string().optional(),
    translations: z.union([
      z.record(z.string(), z.string()),
      z.array(
        z.object({
          code: z.string(),
          name: z.string().optional(),
          native: z.string().optional(),
          text: z.string(),
        }),
      ),
    ]),
  })
  .transform((data) => {
    const detected = data.detected_source_language || data.detected_source || 'en'
    let translationsMap: Record<string, string> = {}
    if (Array.isArray(data.translations)) {
      for (const item of data.translations) {
        if (item && item.code) {
          translationsMap[item.code] = item.text || ''
        }
      }
    } else if (data.translations && typeof data.translations === 'object') {
      translationsMap = data.translations as Record<string, string>
    }
    return {
      detected_source_language: detected,
      translations: translationsMap,
      source_text: data.source_text || '',
    }
  })
export type AiLocalizeResponse = z.infer<typeof aiLocalizeResponseSchema>

export const aiBatchItemInputSchema = z.object({
  id: z.union([z.number(), z.string()]),
  text: z.string(),
  entity: z.string().optional(),
  field: z.string().optional(),
})
export type AiBatchItemInput = z.infer<typeof aiBatchItemInputSchema>

export const aiBatchLocalizeInputSchema = z.object({
  items: z.array(aiBatchItemInputSchema),
  target_language: z.string(),
  context: z.string().optional(),
})
export type AiBatchLocalizeInput = z.infer<typeof aiBatchLocalizeInputSchema>

export const aiBatchItemResponseSchema = z
  .object({
    id: z.union([z.number(), z.string()]),
    text: z.string().optional(),
    translation: z.string().optional(),
    source_text: z.string().optional(),
    entity: z.string().optional(),
    field: z.string().optional(),
    target_language: z.string().optional(),
  })
  .transform((item) => ({
    id: typeof item.id === 'string' ? Number(item.id) || item.id : item.id,
    text: item.translation || item.text || '',
    translation: item.translation || item.text || '',
    source_text: item.source_text || '',
    entity: item.entity || '',
    field: item.field || '',
    target_language: item.target_language || '',
  }))
export type AiBatchItemResponse = z.infer<typeof aiBatchItemResponseSchema>

export const aiBatchLocalizeResponseSchema = z.object({
  items: z.array(aiBatchItemResponseSchema),
})
export type AiBatchLocalizeResponse = z.infer<typeof aiBatchLocalizeResponseSchema>

export const aiApplyTranslationItemSchema = z.object({
  entity: z.string(),
  object_id: z.number(),
  field: z.string(),
  language: z.string(),
  text: z.string(),
})
export type AiApplyTranslationItem = z.infer<typeof aiApplyTranslationItemSchema>

export const aiApplyTranslationsInputSchema = z.object({
  translations: z.array(aiApplyTranslationItemSchema),
})
export type AiApplyTranslationsInput = z.infer<typeof aiApplyTranslationsInputSchema>

export const aiApplyTranslationsResponseSchema = z.object({
  applied: z.number(),
  status: z.string(),
})
export type AiApplyTranslationsResponse = z.infer<typeof aiApplyTranslationsResponseSchema>
