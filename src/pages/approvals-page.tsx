'use client'

/**
 * The review queue.
 *
 * Two things matter here: a reviewer has to understand *what* they are looking
 * at before they click, and the queue has to stay usable when it grows. The
 * first is an explainer behind the info button next to the title, so it stays
 * out of the way until it is asked for; the second is server pagination
 * through the shared `<Pagination>` control.
 */

import { localizedGroup, makeLab, translate, weekMark } from '@/i18n'
import { formatCalendarDate } from '@/lib/ethiopian'
import type { Locale } from '@/i18n'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  CheckCheck,
  ClipboardCheck,
  CornerDownLeft,
  Inbox,
  Info,
  Loader2,
  Lock,
  RefreshCw,
  Send,
  X,
} from 'lucide-react'
import { Pagination } from '@/components/ui/pagination'
import { useWorkspace } from '@/components/workspace-provider'
import { errorMessage } from '@/api/client'
import { useDecidePlanSubmissionMutation, usePlanSubmissionsQuery } from '@/api/hadaf-api'
import type { ApprovalItem } from '@/lib/types'

type Tab = 'pending' | 'history'

const PAGE_SIZE = 20

function timeAgo(iso: string): string {
  const then = new Date(iso).getTime()
  if (!Number.isFinite(then)) return ''
  const minutes = Math.round((Date.now() - then) / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  return `${Math.round(hours / 24)} d ago`
}

function statusPill(status: ApprovalItem['status'], locale: Locale) {
  if (status === 'PENDING') {
    return <span className="hx-pill is-pending">{translate(locale, 'Waiting', 'ይጠበቃል')}</span>
  }
  if (status === 'APPROVED') {
    return <span className="hx-pill is-approved">{translate(locale, 'Approved', 'ጸድቋል')}</span>
  }
  return <span className="hx-pill is-returned">{translate(locale, 'Returned', 'ተመላሽ')}</span>
}

export function ApprovalsView({ locale }: { locale: Locale }) {
  const lab = makeLab(locale)
  const { pendingApprovals, loadApprovals, decide, can, notify, bootstrap } = useWorkspace()

  const [tab, setTab] = useState<Tab>('pending')
  const [offset, setOffset] = useState(0)
  const [rows, setRows] = useState<ApprovalItem[]>([])
  const [total, setTotal] = useState(0)
  const [limit, setLimit] = useState(PAGE_SIZE)
  const [loading, setLoading] = useState(true)
  const [returning, setReturning] = useState<number | null>(null)
  const [decisionMode, setDecisionMode] = useState<'APPROVE' | 'REJECT'>('REJECT')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState<number | null>(null)
  const [planReturning, setPlanReturning] = useState<number | null>(null)
  const [planDecisionMode, setPlanDecisionMode] = useState<'APPROVE' | 'REJECT'>('REJECT')
  const [planNote, setPlanNote] = useState('')
  const [planBusy, setPlanBusy] = useState<number | null>(null)
  const [explainOpen, setExplainOpen] = useState(false)
  const requestSeq = useRef(0)

  const canDecide = can('APPROVAL', 'APPROVE') || can('APPROVAL', 'REJECT')
  const canViewPlans = can('APPROVAL', 'VIEW_QUEUE', 'APPROVE', 'REJECT')
  const { data: planSubmissionData, isLoading: loadingPlans } = usePlanSubmissionsQuery(undefined, {
    skip: !canViewPlans,
  })
  const [decidePlanSubmission] = useDecidePlanSubmissionMutation()
  const planRows = (planSubmissionData?.results ?? []).filter((item) =>
    tab === 'pending' ? item.status === 'PENDING' : item.status === 'APPROVED' || item.status === 'REJECTED',
  )

  const fetchPage = useCallback(
    async (nextOffset: number) => {
      const seq = ++requestSeq.current
      setLoading(true)
      try {
        const result = await loadApprovals({
          status: tab === 'pending' ? 'PENDING' : 'APPROVED,REJECTED',
          limit: PAGE_SIZE,
          offset: nextOffset,
        })
        if (seq !== requestSeq.current) return
        setRows(result.results)
        setTotal(result.count)
        setOffset(result.offset ?? nextOffset)
        setLimit(result.limit ?? PAGE_SIZE)
      } catch (cause) {
        if (seq !== requestSeq.current) return
        notify(
          cause instanceof Error
            ? cause.message
            : translate(locale, 'The queue could not be loaded.', 'ወረፋው ሊጫን አልቻለም።'),
        )
      } finally {
        if (seq === requestSeq.current) setLoading(false)
      }
    },
    [loadApprovals, locale, notify, tab],
  )

  useEffect(() => {
    setRows([])
    setOffset(0)
    void fetchPage(0)
  }, [fetchPage])

  const grouped = useMemo(() => {
    const map = new Map<string, ApprovalItem[]>()
    rows.forEach((item) => {
      const key = `W${item.week_sequence} · ${item.office}`
      map.set(key, [...(map.get(key) ?? []), item])
    })
    return [...map.entries()]
  }, [rows])

  async function handleApprove(item: ApprovalItem, approvalNote = '') {
    setBusy(item.id)
    const ok = await decide(item.id, 'APPROVE', approvalNote.trim())
    setBusy(null)
    if (ok) {
      setReturning(null)
      setNote('')
      await fetchPage(offset)
    }
  }

  async function handleReturn(item: ApprovalItem) {
    if (note.trim().length < 4) {
      notify(lab('Add a short reason so the office knows what to fix.', 'ጽ/ቤቱ ምን እንዲያስተካክል እንዲያውቅ አጭር ምክንያት ይጻፉ።'))
      return
    }
    setBusy(item.id)
    const ok = await decide(item.id, 'REJECT', note.trim())
    setBusy(null)
    if (ok) {
      setReturning(null)
      setNote('')
      await fetchPage(offset)
    }
  }

  async function approveAll() {
    if (!rows.length) return
    setBusy(-1)
    for (const item of rows) {
      await decide(item.id, 'APPROVE')
    }
    setBusy(null)
    await fetchPage(offset)
  }

  async function handlePlanDecision(id: number, decision: 'APPROVE' | 'REJECT', note = '') {
    setPlanBusy(id)
    try {
      await decidePlanSubmission({ id, decision, note }).unwrap()
      setPlanReturning(null)
      setPlanNote('')
    } catch (cause) {
      notify(errorMessage(cause))
    } finally {
      setPlanBusy(null)
    }
  }

  const visible = rows

  return (
    <section className="hx-section">
      <div className="hx-section-head">
        <div>
          <div className="hx-eyebrow">
            {lab('Review queue', 'የግምገማ ወረፋ')}
          </div>
          <div className="hx-title-row">
            <h1>{lab('Approvals', 'ማጽደቅ')}</h1>
            <button
              type="button"
              className="hx-info-btn"
              onClick={() => setExplainOpen(true)}
              aria-label={lab('What is an approval?', 'ማጽደቅ ምን ማለት ነው?')}
              title={lab('What is an approval?', 'ማጽደቅ ምን ማለት ነው?')}
            >
              <Info size={15} />
            </button>
          </div>
          <p>
            {lab(
              `${pendingApprovals} weekly ${pendingApprovals === 1 ? 'update is' : 'updates are'} waiting for review.`,
              `${pendingApprovals} ሳምንታዊ ማስረከቦች ለግምገማ ይጠብቃሉ።`,
            )}
          </p>
        </div>
        <div className="hx-head-actions">
          <button className="hx-btn hx-btn-ghost" onClick={() => void fetchPage(offset)} disabled={loading}>
            <RefreshCw size={15} className={loading ? 'hx-spin' : undefined} /> {lab('Refresh', 'አድስ')}
          </button>
          {tab === 'pending' && (
            <button className="hx-btn hx-btn-primary" onClick={approveAll} disabled={!canDecide || !visible.length || busy !== null}>
              <CheckCheck size={15} /> {lab(`Approve this page (${visible.length})`, `ይህን ገጽ አጽድቅ (${visible.length})`)}
            </button>
          )}
        </div>
      </div>

      <div className="hx-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'pending'} className={tab === 'pending' ? 'is-active' : ''} onClick={() => setTab('pending')}>
          {lab('Waiting for you', 'ይጠብቃሉ')} <b>{pendingApprovals}</b>
        </button>
        <button role="tab" aria-selected={tab === 'history'} className={tab === 'history' ? 'is-active' : ''} onClick={() => setTab('history')}>
          {lab('Already decided', 'የተወሰኑ')}
        </button>
      </div>

      {canViewPlans && (
        <div className="hx-panel" style={{ marginBottom: 16, padding: 18 }}>
          <h2 style={{ marginTop: 0 }}>{lab('90-Day Plan submissions', 'የ90 ቀናት ዕቅድ ማስረከቦች')}</h2>
          {loadingPlans ? (
            <p>{lab('Loading plan submissions…', 'የዕቅድ ማስረከቦችን በመጫን ላይ…')}</p>
          ) : !planRows.length ? (
            <p>{lab('No plan submissions in this view.', 'በዚህ እይታ ውስጥ የዕቅድ ማስረከብ የለም።')}</p>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {planRows.map((item) => {
                const isReturning = planReturning === item.id
                const canReviewItem = item.status === 'PENDING' && item.submitted_by_id !== bootstrap?.user.id
                return (
                  <article key={item.id} className="hx-approval-row" style={{ padding: 12, border: '1px solid var(--hx-border)', borderRadius: 8 }}>
                    <div className="hx-approval-main">
                      <strong>{item.office} · {item.fiscal_year} · {item.quarter}</strong>
                      <div className="hx-approval-meta">
                        <span>{lab('Submitted by', 'ያስረከበው')} {item.submitted_by || lab('unknown', 'ያልታወቀ')}</span>
                        {item.status === 'PENDING'
                          ? statusPill('PENDING', locale)
                          : item.status === 'APPROVED'
                            ? statusPill('APPROVED', locale)
                            : statusPill('REJECTED', locale)}
                      </div>
                      {item.note && <p className="hx-remark is-note">{lab('Reviewer note', 'የገምጋሚ ማስታወሻ')}: {item.note}</p>}
                    </div>
                    {canReviewItem && (
                      <div className="hx-approval-actions">
                        <button
                          className="hx-btn hx-btn-primary"
                          onClick={() => {
                            if (isReturning && planDecisionMode === 'APPROVE') {
                              setPlanReturning(null)
                              setPlanNote('')
                            } else {
                              setPlanDecisionMode('APPROVE')
                              setPlanReturning(item.id)
                            }
                          }}
                          disabled={!canDecide || planBusy === item.id}
                        >
                          <Check size={14} /> {lab('Approve plan', 'ዕቅዱን አጽድቅ')}
                        </button>
                        <button
                          className="hx-btn hx-btn-ghost"
                          onClick={() => {
                            if (isReturning && planDecisionMode === 'REJECT') {
                              setPlanReturning(null)
                              setPlanNote('')
                            } else {
                              setPlanDecisionMode('REJECT')
                              setPlanReturning(item.id)
                            }
                          }}
                          disabled={!canDecide || planBusy === item.id}
                        >
                          <CornerDownLeft size={14} /> {lab('Return plan', 'ዕቅዱን መልስ')}
                        </button>
                      </div>
                    )}
                    {isReturning && (
                      <div className="hx-return-box">
                        <label>
                          <span>
                            {planDecisionMode === 'APPROVE'
                              ? lab('Approval remark (optional)', 'የማጽደቂያ ማስታወሻ (አማራጭ)')
                              : lab('Reason for returning', 'የመመለሻ ምክንያት')}
                          </span>
                          <textarea
                            value={planNote}
                            onChange={(event) => setPlanNote(event.target.value)}
                            rows={2}
                            placeholder={
                              planDecisionMode === 'APPROVE'
                                ? lab('Optional note to include with approval…', 'ከማጽደቁ ጋር የሚላክ አማራጭ ማስታወሻ…')
                                : undefined
                            }
                          />
                        </label>
                        <div>
                          <button
                            className="hx-btn hx-btn-ghost"
                            onClick={() => {
                              setPlanReturning(null)
                              setPlanNote('')
                            }}
                          >
                            <X size={14} /> {lab('Cancel', 'ሰርዝ')}
                          </button>
                          {planDecisionMode === 'APPROVE' ? (
                            <button
                              className="hx-btn hx-btn-primary"
                              onClick={() => void handlePlanDecision(item.id, 'APPROVE', planNote.trim())}
                              disabled={planBusy === item.id}
                            >
                              <Check size={14} /> {lab('Confirm approval', 'ማጽደቁን አረጋግጥ')}
                            </button>
                          ) : (
                            <button
                              className="hx-btn hx-btn-danger"
                              onClick={() => void handlePlanDecision(item.id, 'REJECT', planNote.trim())}
                              disabled={planBusy === item.id || planNote.trim().length < 4}
                            >
                              <CornerDownLeft size={14} /> {lab('Send back', 'መልስ')}
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          )}
        </div>
      )}

      {loading && !visible.length ? (
        <div className="hx-empty-card">
          <Loader2 size={22} className="hx-spin" />
          <h2>{lab('Reading the queue…', 'ወረፋውን በማንበብ ላይ…')}</h2>
        </div>
      ) : !visible.length ? (
        <div className="hx-empty-card">
          <Inbox size={26} />
          <h2>{tab === 'pending' ? lab('Nothing is waiting for review', 'ለግምገማ የሚጠብቅ የለም') : lab('No decisions recorded yet', 'እስካሁን የተመዘገበ ውሳኔ የለም')}</h2>
          <p>
            {tab === 'pending'
              ? lab('Submitted weekly updates appear here the moment an office sends them.', 'ጽ/ቤት ሲያስረክብ ሳምንታዊ ማስረከቦች እዚህ ይታያሉ።')
              : lab('Approved and returned submissions stay listed here with who decided and when.', 'የጸደቁና የተመለሱ ማስረከቦች ከወሳኙና ከሰዓቱ ጋር እዚህ ይቀመጣሉ።')}
          </p>
        </div>
      ) : (
        <div className="hx-approval-groups">
          {grouped.map(([group, items]) => (
            <article className="hx-panel hx-approval-group" key={group}>
              <header>
                <div>
                  <strong>
                    {weekMark(locale, items[0].week_sequence)} ·{' '}
                    {localizedGroup(items[0].translations, 'office', 'name', locale, items[0].office, items[0].office_am)}
                  </strong>
                  <span>
                    {items.length} {items.length === 1 ? lab('submission', 'ማስረከብ') : lab('submissions', 'ማስረከቦች')} ·{' '}
                    {lab('deadline', 'የመጨረሻ ጊዜ')}{' '}
                    {formatCalendarDate(items[0].week_deadline, locale)}
                  </span>
                </div>
                <i className={`hx-dot color-${items[0].cluster_color}`} />
              </header>
              <ul>
                {items.map((item) => {
                  const change = item.change_pct
                  const isReturning = returning === item.id
                  return (
                    <li key={item.id} className="hx-approval-row">
                      <div className="hx-approval-main">
                        <div className="hx-approval-title">
                          <strong>{localizedGroup(item.translations, 'action', 'title', locale, item.action, item.action_am)}</strong>
                          <small>
                            {localizedGroup(item.translations, 'goal', 'title', locale, item.goal, item.goal_am)} ·{' '}
                            {localizedGroup(item.translations, 'cluster', 'name', locale, item.cluster, item.cluster_am)}
                          </small>
                        </div>
                        <div className="hx-approval-figures">
                          <div>
                            <span>{lab('Reported', 'የተዘገበ')}</span>
                            <strong>
                              {item.actual} <small>{item.unit}</small>
                            </strong>
                          </div>
                          <div>
                            <span>{lab('Previous week', 'ያለፈው ሳምንት')}</span>
                            <strong>{item.previous === null ? '—' : item.previous}</strong>
                          </div>
                          <div>
                            <span>{lab('Change', 'ለውጥ')}</span>
                            <strong className={change === null ? undefined : change >= 0 ? 'is-up' : 'is-down'}>
                              {change === null ? '—' : (
                                <>
                                  {change >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                                  {Math.abs(change)}%
                                </>
                              )}
                            </strong>
                          </div>
                        </div>
                        <div className="hx-approval-meta">
                          <span className="hx-avatar">{item.submitted_by_initials || '—'}</span>
                          <span>
                            {lab('Submitted by', 'ያስረከበው')} {item.submitted_by || lab('unknown', 'ያልታወቀ')} · {timeAgo(item.submitted_at)}
                          </span>
                          {statusPill(item.status, locale)}
                        </div>
                        {item.remark && <p className="hx-remark">“{item.remark}”</p>}
                        {item.note && (
                          <p className="hx-remark is-note">
                            {lab('Reviewer note', 'የገምጋሚ ማስታወሻ')}: {item.note}
                          </p>
                        )}
                      </div>

                      {item.status === 'PENDING' && (
                        <div className="hx-approval-actions">
                          <button
                            className="hx-btn hx-btn-primary"
                            onClick={() => {
                              if (isReturning && decisionMode === 'APPROVE') {
                                setReturning(null)
                                setNote('')
                              } else {
                                setDecisionMode('APPROVE')
                                setReturning(item.id)
                              }
                            }}
                            disabled={!canDecide || busy === item.id}
                            title={lab('Approve and lock this row', 'ይህን ረድፍ አጽድቅና ቆልፍ')}
                          >
                            <Check size={14} /> {lab('Approve', 'አጽድቅ')}
                          </button>
                          <button
                            className="hx-btn hx-btn-ghost"
                            onClick={() => {
                              if (isReturning && decisionMode === 'REJECT') {
                                setReturning(null)
                                setNote('')
                              } else {
                                setDecisionMode('REJECT')
                                setReturning(item.id)
                              }
                            }}
                            disabled={!canDecide}
                            title={lab('Send it back with a reason', 'ከምክንያት ጋር መልስ')}
                          >
                            <CornerDownLeft size={14} /> {lab('Return', 'መልስ')}
                          </button>
                        </div>
                      )}

                      {isReturning && (
                        <div className="hx-return-box">
                          <label>
                            <span>
                              {decisionMode === 'APPROVE'
                                ? lab('Approval remark (optional)', 'የማጽደቂያ ማስታወሻ (አማራጭ)')
                                : lab('Reason for returning', 'የመመለሻ ምክንያት')}
                            </span>
                            <textarea
                              value={note}
                              onChange={(event) => setNote(event.target.value)}
                              rows={2}
                              placeholder={
                                decisionMode === 'APPROVE'
                                  ? lab('Optional note to include with approval…', 'ከማጽደቁ ጋር የሚላክ አማራጭ ማስታወሻ…')
                                  : lab(
                                      'What should the office correct before resubmitting?',
                                      'ጽ/ቤቱ እንደገና ከማስረከቡ በፊት ምን ማስተካከል አለበት?',
                                    )
                              }
                            />
                          </label>
                          <div>
                            <button className="hx-btn hx-btn-ghost" onClick={() => { setReturning(null); setNote('') }}>
                              <X size={14} /> {lab('Cancel', 'ሰርዝ')}
                            </button>
                            {decisionMode === 'APPROVE' ? (
                              <button className="hx-btn hx-btn-primary" onClick={() => void handleApprove(item, note)} disabled={busy === item.id}>
                                <Check size={14} /> {lab('Confirm approval', 'ማጽደቁን አረጋግጥ')}
                              </button>
                            ) : (
                              <button className="hx-btn hx-btn-danger" onClick={() => handleReturn(item)} disabled={busy === item.id}>
                                <CornerDownLeft size={14} /> {lab('Send back', 'መልስ')}
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            </article>
          ))}
        </div>
      )}

      <div className="hx-panel hx-pagination-shell">
        <Pagination
          count={total}
          limit={limit}
          offset={offset}
          onOffsetChange={(next) => void fetchPage(next)}
          busy={loading}
          locale={locale}
          itemLabel={tab === 'pending' ? lab('submissions', 'ማስረከቦች') : lab('decisions', 'ውሳኔዎች')}
        />
      </div>

      <div className="hx-footnote">
        <ClipboardCheck size={14} />
        {lab(
          'Decisions are written to the audit log with the reviewer, timestamp and note.',
          'ውሳኔዎች ከገምጋሚው፣ ከሰዓቱና ከማስታወሻው ጋር በምዝገባ ውስጥ ይፃፋሉ።',
        )}
      </div>

      {/* The explainer lives behind the info button so the queue opens straight
          into the work, and it can be reopened at any time. */}
      {explainOpen && (
        <div className="hx-modal-overlay" onClick={() => setExplainOpen(false)}>
          <div
            className="hx-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="hx-approval-help"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="hx-modal-head">
              <div>
                <h3 id="hx-approval-help">{lab('What is an approval?', 'ማጽደቅ ምን ማለት ነው?')}</h3>
              </div>
              <button
                type="button"
                className="hx-modal-close"
                onClick={() => setExplainOpen(false)}
                aria-label={lab('Close', 'ዝጋ')}
              >
                <X size={16} />
              </button>
            </div>
            <div className="hx-modal-body">
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.65, color: 'var(--hx-ink-2)' }}>
                {lab(
                  'An office enters its weekly numbers, submits the week, and a reviewer above it either locks the numbers in or sends them back. Nothing on this page changes a plan target — it only decides whether the reported actuals are final.',
                  'ጽ/ቤት ሳምንታዊ ቁጥሮቹን አስገብቶ ሳምንቱን ያስረክባል፤ ከሱ በላይ ያለ ገምጋሚ ቁጥሮቹን ወይ ያጸድቃል ወይ መልሶ ይልካል። በዚህ ገጽ ላይ የሚቀየረው የዕቅድ ግብ ሳይሆን የተዘገቡት ውጤቶች የመጨረሻ መሆናቸው ነው።',
                )}
              </p>
              <ol className="hx-explain-steps is-stacked">
                <li>
                  <span className="hx-step-icon is-blue">
                    <Send size={14} />
                  </span>
                  <div>
                    <strong>{lab('1 · An office submits a week', '1 · ጽ/ቤት ሳምንቱን ያስረክባል')}</strong>
                    <p>{lab('Drafts in an open week become submissions with the author and time attached.', 'በክፍት ሳምንት ውስጥ ያሉ ረቂቆች ከጸሐፊና ከሰዓት ጋር ማስረከብ ይሆናሉ።')}</p>
                  </div>
                </li>
                <li>
                  <span className="hx-step-icon is-amber">
                    <Inbox size={14} />
                  </span>
                  <div>
                    <strong>{lab('2 · It lands in this queue', '2 · በዚህ ወረፋ ውስጥ ይገባል')}</strong>
                    <p>{lab('Only offices inside your scope appear, so you never review outside your responsibility.', 'በእርስዎ ክልል ውስጥ ያሉ ጽ/ቤቶች ብቻ ይታያሉ።')}</p>
                  </div>
                </li>
                <li>
                  <span className="hx-step-icon is-teal">
                    <Lock size={14} />
                  </span>
                  <div>
                    <strong>{lab('3 · Approve locks the numbers', '3 · ማጽደቅ ቁጥሮቹን ይቆልፋል')}</strong>
                    <p>{lab('The office can no longer edit the row. The decision, reviewer and time go to the audit log.', 'ጽ/ቤቱ ረድፉን ማርትዕ አይችልም። ውሳኔው፣ ገምጋሚውና ሰዓቱ በምዝገባ ውስጥ ይቀመጣሉ።')}</p>
                  </div>
                </li>
                <li>
                  <span className="hx-step-icon is-rose">
                    <CornerDownLeft size={14} />
                  </span>
                  <div>
                    <strong>{lab('4 · Return reopens the draft', '4 · መመለስ ረቂቁን እንደገና ይከፍታል')}</strong>
                    <p>{lab('A reason is required. The office fixes the numbers and submits again.', 'ምክንያት ያስፈልጋል። ጽ/ቤቱ ቁጥሮቹን አስተካክሎ እንደገና ያስረክባል።')}</p>
                  </div>
                </li>
              </ol>
            </div>
            <div className="hx-modal-foot">
              <button type="button" className="hx-btn hx-btn-primary" onClick={() => setExplainOpen(false)}>
                {lab('Close', 'ዝጋ')}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
