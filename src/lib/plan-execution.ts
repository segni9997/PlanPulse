export type WeekStatus = {
  isClosed: boolean
  isLocked?: boolean
  deadline?: string | Date | null
}

export type PlanScope = 'office' | 'cluster' | 'overall'

export function isWeekClosed(week: WeekStatus, now = new Date()): boolean {
  if (week.isClosed || week.isLocked) return true
  if (!week.deadline) return false
  return new Date(week.deadline).getTime() < now.getTime()
}

export function calculateWeekOverWeekChange(current: number, previous: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(previous)) return null
  if (previous === 0) return current === 0 ? 0 : null
  return ((current - previous) / Math.abs(previous)) * 100
}

export function calculatePaceForecast(
  observedValues: number[],
  elapsedWeeks: number,
  totalWeeks: number,
  target: number,
): { projected: number; targetAttainment: number } {
  const safeElapsed = Math.max(0, Math.min(elapsedWeeks, totalWeeks))
  const safeTotal = Math.max(totalWeeks, 1)
  const observedTotal = observedValues.slice(0, safeElapsed).reduce((sum, value) => sum + (Number.isFinite(value) ? value : 0), 0)
  const weeklyRate = safeElapsed ? observedTotal / safeElapsed : 0
  const projected = weeklyRate * safeTotal
  return { projected, targetAttainment: target > 0 ? (projected / target) * 100 : 0 }
}

export function filterPlanRowsByScope<T extends { officeId: string; clusterId: string }>(
  rows: T[],
  scope: PlanScope,
  officeId?: string,
  clusterId?: string,
): T[] {
  if (scope === 'office') return officeId ? rows.filter((row) => row.officeId === officeId) : rows
  if (scope === 'cluster') return clusterId ? rows.filter((row) => row.clusterId === clusterId) : rows
  return rows
}

export function assertOfficeCanEditWeek(week: WeekStatus, now = new Date()): void {
  if (isWeekClosed(week, now)) {
    throw new Error('Weekly actuals cannot be changed after the week has closed.')
  }
}
