'use client'

/**
 * Roles & permissions.
 *
 * The matrix is grouped by resource and every action is a row of scope pills:
 * one click to grant, one click to narrow. The save bar sticks to the bottom so
 * a long matrix never hides the action that commits it.
 */

import { localizedText, makeLab } from '@/i18n'
import type { Locale } from '@/i18n'
import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Check,
  ChevronRight,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { useWorkspace } from '@/components/workspace-provider'
import { Pagination } from '@/components/ui/pagination'
import { Switch } from '@/components/ui/switch'
import type { RoleRule, ScopeKey } from '@/lib/types'


const SCOPES: ScopeKey[] = ['ALL_CLUSTERS', 'OWN_CLUSTER', 'ALL_OFFICES', 'OWN_OFFICE']

/**
 * Resources that describe the workspace itself rather than rows inside it.
 * A quarter opened for one cluster is open for everybody, so a calendar right
 * is a plain on/off switch; the cluster/office pills would promise a filter
 * the server does not apply.
 */
const WORKSPACE_WIDE = new Set(['PLANNING_CALENDAR'])

const SCOPE_TEXT: Record<'en' | 'am' | 'om', Record<ScopeKey, { short: string; long: string }>> = {
  en: {
    ALL_CLUSTERS: { short: 'All', long: 'Every cluster and office' },
    OWN_CLUSTER: { short: 'Cluster', long: 'Only the assigned clusters' },
    ALL_OFFICES: { short: 'Offices', long: 'Every office, cluster by cluster' },
    OWN_OFFICE: { short: 'Office', long: 'Only the assigned office' },
  },
  am: {
    ALL_CLUSTERS: { short: 'ሁሉም', long: 'ሁሉም ክላስተርና ጽ/ቤት' },
    OWN_CLUSTER: { short: 'ክላስተር', long: 'የተመደቡ ክላስተሮች ብቻ' },
    ALL_OFFICES: { short: 'ጽ/ቤቶች', long: 'ሁሉም ጽ/ቤቶች' },
    OWN_OFFICE: { short: 'ጽ/ቤት', long: 'የተመደበው ጽ/ቤት ብቻ' },
  },
  om: {
    ALL_CLUSTERS: { short: 'Hunda', long: 'Kilastara fi waajjira hunda' },
    OWN_CLUSTER: { short: 'Kilastara', long: 'Kilastaroota ramadaman qofa' },
    ALL_OFFICES: { short: 'Wajjiraale', long: 'Waajjira hunda, kilastara kilastaraan' },
    OWN_OFFICE: { short: 'Waajjira', long: 'Waajjira ramadame qofa' },
  },
}

/** Scope names for any other language fall back to English. */
function scopeText(locale: Locale) {
  return SCOPE_TEXT[locale as 'en' | 'am' | 'om'] ?? SCOPE_TEXT.en
}

const ACTION_TEXT: Record<string, string> = {
  CREATE: 'Create',
  UPDATE: 'Update',
  DELETE: 'Delete',
  LOCK: 'Lock',
  SUBMIT: 'Submit',
  VIEW_QUEUE: 'View queue',
  APPROVE: 'Approve',
  REJECT: 'Return',
  VIEW: 'View',
  EXPORT: 'Export',
  ASSIGN: 'Assign',
  EDIT_PAST: 'Edit past weeks',
  MANAGE_ALL: 'Manage all sub-cities',
  ACTIVATE: 'Activate',
}

export function RoleScopeBuilder({ locale }: { locale: Locale }) {
  const { roles, permissionCatalog, bootstrap, saveRoleRules, createRole, updateRole, deleteRole, can, notify } =
    useWorkspace()
  const [selectedId, setSelectedId] = useState<number | null>(roles[0]?.id ?? null)
  const [drafts, setDrafts] = useState<Record<number, RoleRule[]>>({})
  const [saving, setSaving] = useState(false)
  const [roleSearch, setRoleSearch] = useState('')
  const [actionSearch, setActionSearch] = useState('')

  // Pagination states
  const ROLE_PAGE_SIZE = 8
  const [roleOffset, setRoleOffset] = useState(0)
  const GROUP_PAGE_SIZE = 8
  const [groupOffset, setGroupOffset] = useState(0)

  useEffect(() => {
    setRoleOffset(0)
  }, [roleSearch])

  useEffect(() => {
    setGroupOffset(0)
  }, [actionSearch, selectedId])

  // Modals state
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)

  // Form states
  const [newRoleName, setNewRoleName] = useState('')
  const [newRoleNameAm, setNewRoleNameAm] = useState('')
  const [newRoleInitials, setNewRoleInitials] = useState('')
  const [newRoleDescription, setNewRoleDescription] = useState('')
  const [cloneFromId, setCloneFromId] = useState<'empty' | number>('empty')
  const [isCreating, setIsCreating] = useState(false)

  const [editRoleName, setEditRoleName] = useState('')
  const [editRoleNameAm, setEditRoleNameAm] = useState('')
  const [editRoleInitials, setEditRoleInitials] = useState('')
  const [editRoleDescription, setEditRoleDescription] = useState('')
  const [isUpdating, setIsUpdating] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const lab = makeLab(locale)
  const canEdit = can('ROLE_PERMISSION', 'UPDATE')
  const canCreate = can('ROLE_PERMISSION', 'CREATE', 'UPDATE')
  const canDelete = can('ROLE_PERMISSION', 'DELETE', 'UPDATE')
  // A pinned account's "All" stops at its sub-city. Say so in the legend and in
  // every tooltip, so a scope pill is never read as tenant-wide.
  const scopes = useMemo(() => {
    const text = scopeText(locale)
    const container = bootstrap?.user.subcity
    if (!container) return text
    return {
      ...text,
      ALL_CLUSTERS: { ...text.ALL_CLUSTERS, long: `${text.ALL_CLUSTERS.long} in ${container}` },
      ALL_OFFICES: { ...text.ALL_OFFICES, long: `${text.ALL_OFFICES.long} in ${container}` },
    }
  }, [locale, bootstrap])

  useEffect(() => {
    if (selectedId === null && roles.length) setSelectedId(roles[0].id)
  }, [roles, selectedId])

  const visibleRoles = useMemo(() => {
    const needle = roleSearch.trim().toLowerCase()
    if (!needle) return roles
    return roles.filter((role) => `${role.name} ${role.name_am} ${role.description}`.toLowerCase().includes(needle))
  }, [roles, roleSearch])

  const pagedRoles = useMemo(
    () => visibleRoles.slice(roleOffset, roleOffset + ROLE_PAGE_SIZE),
    [visibleRoles, roleOffset],
  )

  const activeRole = useMemo(
    () => roles.find((role) => role.id === selectedId) ?? roles[0],
    [roles, selectedId],
  )

  const draft = activeRole ? drafts[activeRole.id] : undefined
  const rules = draft ?? activeRole?.rules ?? []
  const dirty = Boolean(draft && activeRole)

  // Ownership decides the affordances, not just the capability: the server keeps
  // a role to its author and refuses edits to the role an account holds.
  const manageBlock =
    activeRole?.manage_block ?? (activeRole?.may_manage === false ? 'NOT_OWNER' : null)
  const canEditActive = canEdit && !manageBlock
  const author = activeRole?.created_by
  const lockTitle =
    manageBlock === 'SELF_ROLE'
      ? lab('This is the role you hold', 'ይህ እርስዎ የያዙት ሚና ነው')
      : author
        ? `${lab('Created by', 'የፈጠረው')} ${author.label || author.username}`
        : lab('Read only', 'ለንባብ ብቻ')
  const lockHint =
    manageBlock === 'SELF_ROLE'
      ? lab(
          'Your own role and access can only be changed by another administrator.',
          'የራስዎን ሚናና ፈቃድ ለውጥ ማድረግ የሚችለው ሌላ አስተዳዳሪ ብቻ ነው።',
        )
      : lab(
          'Only the account that created a role can change it. Copy its rules into a role of your own instead.',
          'ሚናን ማሻሻል የሚችለው የፈጠረው መለያ ብቻ ነው። በምትኩ ደንቦቹን ወደ ራስዎ ሚና ይቅዱ።',
        )

  const needle = actionSearch.trim().toLowerCase()
  const groups = useMemo(
    () =>
      permissionCatalog
        .map((resource) => {
          const actions = resource.actions.filter(
            (action) =>
              !needle ||
              resource.label.toLowerCase().includes(needle) ||
              resource.resource.toLowerCase().includes(needle) ||
              action.code.toLowerCase().includes(needle) ||
              action.label.toLowerCase().includes(needle),
          )
          return { ...resource, actions }
        })
        .filter((group) => group.actions.length > 0),
    [permissionCatalog, needle],
  )

  const pagedGroups = useMemo(
    () => groups.slice(groupOffset, groupOffset + GROUP_PAGE_SIZE),
    [groups, groupOffset],
  )

  const totalActions = permissionCatalog.reduce((sum, resource) => sum + resource.actions.length, 0)

  // Rules the catalog no longer offers (e.g. an action that was narrowed down to
  // a single resource later) still count as held, but must not push the counter
  // past the number of controls on screen.
  const catalogCodes = useMemo(
    () =>
      new Set(
        permissionCatalog.flatMap((resource) => resource.actions.map((action) => `${resource.resource}.${action.code}`)),
      ),
    [permissionCatalog],
  )
  const counted = (list: RoleRule[]) =>
    list.filter((rule) => catalogCodes.has(`${rule.resource}.${rule.action}`)).length
  const granted = counted(rules)

  function setRule(resource: string, action: string, scope: ScopeKey | '') {
    if (!activeRole || !canEdit) return
    setDrafts((current) => {
      const base = current[activeRole.id] ?? activeRole.rules
      const filtered = base.filter((rule) => !(rule.resource === resource && rule.action === action))
      return {
        ...current,
        [activeRole.id]: scope ? [...filtered, { resource, action, scope }] : filtered,
      }
    })
  }

  function setGroup(resource: string, actions: string[], scope: ScopeKey | '') {
    if (!activeRole || !canEdit) return
    setDrafts((current) => {
      const base = current[activeRole.id] ?? activeRole.rules
      const filtered = base.filter((rule) => !(rule.resource === resource && actions.includes(rule.action)))
      const added = scope ? actions.map((action) => ({ resource, action, scope })) : []
      return { ...current, [activeRole.id]: [...filtered, ...added] }
    })
  }

  // Granting a rule without picking a scope inherits the scope the role already
  // uses for that resource, so a checkbox never widens access by surprise.
  function siblingScope(resource: string): ScopeKey {
    return rules.find((rule) => rule.resource === resource)?.scope ?? 'ALL_CLUSTERS'
  }

  function grantEverything() {
    if (!activeRole || !canEdit) return
    setDrafts((current) => {
      // Keep rules the catalog does not list instead of dropping them silently.
      const base = current[activeRole.id] ?? activeRole.rules
      const extras = base.filter((rule) => !catalogCodes.has(`${rule.resource}.${rule.action}`))
      return {
        ...current,
        [activeRole.id]: [
          ...extras,
          ...permissionCatalog.flatMap((resource) =>
            resource.actions.map((action) => ({
              resource: resource.resource,
              action: action.code,
              scope: 'ALL_CLUSTERS' as ScopeKey,
            })),
          ),
        ],
      }
    })
  }

  async function persist() {
    if (!activeRole || !draft) return
    setSaving(true)
    const ok = await saveRoleRules(activeRole.id, draft)
    setSaving(false)
    if (ok) {
      setDrafts((current) => {
        const next = { ...current }
        delete next[activeRole.id]
        return next
      })
    }
  }

  function openCreateModal() {
    setNewRoleName('')
    setNewRoleNameAm('')
    setNewRoleInitials('')
    setNewRoleDescription('')
    setCloneFromId('empty')
    setCreateModalOpen(true)
  }

  async function handleCreateRole(e: React.FormEvent) {
    e.preventDefault()
    if (!newRoleName.trim()) {
      notify('Role name is required.')
      return
    }
    setIsCreating(true)
    let initialRules: RoleRule[] | undefined = undefined
    if (cloneFromId !== 'empty') {
      const source = roles.find((r) => r.id === cloneFromId)
      if (source) {
        initialRules = source.rules.map((rule) => ({
          resource: rule.resource,
          action: rule.action,
          scope: rule.scope,
        }))
      }
    }
    const ok = await createRole({
      name: newRoleName.trim(),
      name_am: newRoleNameAm.trim(),
      initials: newRoleInitials.trim().toUpperCase(),
      description: newRoleDescription.trim(),
      rules: initialRules,
    })
    setIsCreating(false)
    if (ok) {
      setCreateModalOpen(false)
    }
  }

  function openEditModal() {
    if (!activeRole) return
    setEditRoleName(activeRole.name)
    setEditRoleNameAm(activeRole.name_am || '')
    setEditRoleInitials(activeRole.initials || '')
    setEditRoleDescription(activeRole.description || '')
    setEditModalOpen(true)
  }

  async function handleUpdateRole(e: React.FormEvent) {
    e.preventDefault()
    if (!activeRole) return
    if (!editRoleName.trim()) {
      notify('Role name is required.')
      return
    }
    setIsUpdating(true)
    const ok = await updateRole(activeRole.id, {
      name: editRoleName.trim(),
      name_am: editRoleNameAm.trim(),
      initials: editRoleInitials.trim().toUpperCase() || undefined,
      description: editRoleDescription.trim(),
    })
    setIsUpdating(false)
    if (ok) {
      setEditModalOpen(false)
    }
  }

  async function handleDeleteRole() {
    if (!activeRole) return
    if (activeRole.member_count > 0) {
      notify(`Cannot delete role "${activeRole.name}" because ${activeRole.member_count} person(s) are assigned to it.`)
      return
    }
    setIsDeleting(true)
    const ok = await deleteRole(activeRole.id)
    setIsDeleting(false)
    if (ok) {
      setDeleteModalOpen(false)
      const remaining = roles.filter((r) => r.id !== activeRole.id)
      if (remaining.length) {
        setSelectedId(remaining[0].id)
      }
    }
  }

  if (!activeRole) {
    return (
      <div className="hx-empty-card">
        <ShieldCheck size={22} />
        <p>{lab('No roles are visible to your account.', 'በመለያዎ የሚታዩ ሚናዎች የሉም።')}</p>
        {canCreate && (
          <button className="hx-btn hx-btn-primary" onClick={openCreateModal}>
            <Plus size={14} /> {lab('Create a role', 'ሚና ፍጠር')}
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="hx-access-layout">
      <aside className="hx-role-list">
        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <h2>{lab('Roles', 'ሚናዎች')}</h2>
            <span>{roles.length}</span>
          </div>
          {canCreate && (
            <button
              type="button"
              className="hx-btn hx-btn-primary hx-btn-tiny"
              onClick={openCreateModal}
              title={lab('Create new role', 'አዲስ ሚና ፍጠር')}
            >
              <Plus size={13} /> {lab('New role', 'አዲስ ሚና')}
            </button>
          )}
        </header>
        <label className="hx-search is-compact">
          <Search size={14} aria-hidden="true" />
          <input
            value={roleSearch}
            onChange={(event) => setRoleSearch(event.target.value)}
            placeholder={lab('Find a role…', 'ሚና ይፈልጉ…')}
            aria-label={lab('Find a role', 'ሚና ይፈልጉ')}
          />
        </label>
        {pagedRoles.map((role) => {
          const share = totalActions ? Math.round((counted(role.rules) / totalActions) * 100) : 0
          return (
            <button
              key={role.id}
              type="button"
              className={`hx-role-choice ${role.id === activeRole.id ? 'is-selected' : ''}`}
              onClick={() => setSelectedId(role.id)}
            >
              <span className="hx-role-avatar">{role.initials}</span>
              <span className="hx-role-copy">
                <strong>
                  {localizedText(role.translations, 'name', locale, role.name, role.name_am)}
                  {role.is_superuser_role && (
                    <span className="hx-pill" style={{ marginLeft: 6, fontSize: 10 }}>
                      <ShieldCheck size={10} /> {lab('Super admin', 'ሱፐር አስተዳዳሪ')}
                    </span>
                  )}
                </strong>
                <small>
                  {role.member_count} {lab('members', 'አባላት')} · {role.rules.length} {lab('rules', 'ደንቦች')}
                </small>
                <span className="hx-role-meter">
                  <i style={{ width: `${share}%` }} />
                </span>
              </span>
              {role.id === activeRole.id && <ChevronRight size={15} />}
            </button>
          )
        })}
        {!visibleRoles.length && <p className="hx-role-note">{lab('No role matches that search.', 'ከፍለጋው ጋር የሚዛመድ ሚና የለም።')}</p>}
        {visibleRoles.length > ROLE_PAGE_SIZE && (
          <div className="hx-sidebar-pagination">
            <Pagination
              count={visibleRoles.length}
              limit={ROLE_PAGE_SIZE}
              offset={roleOffset}
              onOffsetChange={setRoleOffset}
              locale={locale}
              itemLabel={lab('roles', 'ሚናዎች')}
            />
          </div>
        )}
        <p className="hx-role-note">
          {lab(
            'A role is a set of rules. Each rule names one action and the data it may touch.',
            'ሚና የደንቦች ስብስብ ነው። እያንዳንዱ ደንብ አንድ ተግባርና የሚፈቀደውን ውሂብ ይገልጻል።',
          )}
        </p>
      </aside>

      <article className="hx-role-panel">
        <header className="hx-role-head">
          <div className="hx-role-head-main">
            <span className="hx-role-avatar is-large">{activeRole.initials}</span>
            <div>
              <h2>{localizedText(activeRole.translations, 'name', locale, activeRole.name, activeRole.name_am)}</h2>
              <p>{activeRole.description || lab('Custom role', 'ብጁ ሚና')}</p>
            </div>
          </div>
          <div className="hx-role-head-side" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="hx-pill">
              <Users size={13} /> {activeRole.member_count} {lab('members', 'አባላት')}
            </span>
            <span className="hx-pill">
              {granted}/{totalActions} {lab('granted', 'ተሰጥቷል')}
            </span>
            {canEditActive && (
              <button
                type="button"
                className="hx-btn hx-btn-ghost hx-btn-tiny"
                onClick={openEditModal}
                title={lab('Edit role details', 'የሚና መረጃዎችን አርትዕ')}
              >
                <Pencil size={12} /> {lab('Edit', 'አርትዕ')}
              </button>
            )}
            {!activeRole.is_system && canDelete && !manageBlock && (
              <button
                type="button"
                className="hx-btn hx-btn-ghost hx-btn-tiny"
                style={{ color: 'var(--hx-rose)' }}
                onClick={() => setDeleteModalOpen(true)}
                title={lab('Delete role', 'ሚና ሰርዝ')}
              >
                <Trash2 size={12} /> {lab('Delete', 'አጥፋ')}
              </button>
            )}
          </div>
        </header>

        {manageBlock && (
          <div
            role="note"
            style={{
              display: 'flex',
              gap: 10,
              alignItems: 'flex-start',
              margin: '0 0 12px',
              padding: '10px 12px',
              borderRadius: 10,
              border: '1px solid var(--hx-line, #e3e3e3)',
              background: 'var(--hx-surface-2, #faf9f6)',
            }}
          >
            <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 1, color: 'var(--hx-ink-3)' }} />
            <div>
              <strong style={{ display: 'block', fontSize: 13 }}>{lockTitle}</strong>
              <small style={{ color: 'var(--hx-ink-2)', fontSize: 12 }}>{lockHint}</small>
            </div>
          </div>
        )}

        <div className="hx-role-filters">
          <label className="hx-search is-compact">
            <Search size={14} aria-hidden="true" />
            <input
              value={actionSearch}
              onChange={(event) => setActionSearch(event.target.value)}
              placeholder={lab('Find an action…', 'ተግባር ይፈልጉ…')}
              aria-label={lab('Find an action', 'ተግባር ይፈልጉ')}
            />
          </label>
          <div className="hx-scope-legend">
            <span>{lab('Scope', 'ወሰን')}:</span>
            {SCOPES.map((scope) => (
              <em key={scope} title={scopes[scope].long} className={`hx-scope-key is-${scope}`}>
                {scopes[scope].short}
              </em>
            ))}
          </div>
          {canEditActive && (
            <div className="hx-role-quick">
              <button className="hx-btn hx-btn-ghost hx-btn-tiny" onClick={grantEverything} title={lab('Grant every action at full scope', 'ሁሉንም ተግባራት በሙሉ ወሰን ስጥ')}>
                <Sparkles size={13} /> {lab('Grant all', 'ሁሉንም ስጥ')}
              </button>
              <button
                className="hx-btn hx-btn-ghost hx-btn-tiny"
                onClick={() => setDrafts((current) => ({ ...current, [activeRole.id]: [] }))}
                title={lab('Revoke every rule', 'ሁሉንም ደንቦች አንሳ')}
              >
                <X size={13} /> {lab('Clear', 'አጽዳ')}
              </button>
            </div>
          )}
        </div>

        <div className="hx-matrix-wrap">
          {pagedGroups.map((group) => {
            const grantedHere = group.actions.filter((action) =>
              rules.some((rule) => rule.resource === group.resource && rule.action === action.code),
            )
            const allGranted = grantedHere.length === group.actions.length
            return (
              <section key={group.resource} className="hx-perm-group">
                <header>
                  <div>
                    <strong>{group.label}</strong>
                    <small>{group.resource}</small>
                  </div>
                  <span className={`hx-pill ${allGranted ? 'is-approved' : ''}`}>
                    {grantedHere.length}/{group.actions.length} {lab('granted', 'ተሰጥቷል')}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 'auto' }}>
                    <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--hx-ink-3)' }}>
                      {allGranted ? lab('All granted', 'ሁሉም ተሰጥቷል') : lab('Toggle all', 'ሁሉንም ቀይር')}
                    </span>
                    <Switch
                      size="sm"
                      checked={allGranted}
                      disabled={!canEditActive}
                      onCheckedChange={(checked) =>
                        setGroup(
                          group.resource,
                          group.actions.map((action) => action.code),
                          checked ? 'ALL_CLUSTERS' : '',
                        )
                      }
                      title={allGranted ? lab('Revoke this whole area', 'ይህን ክፍል በሙሉ አንሳ') : lab('Grant this whole area', 'ይህን ክፍል በሙሉ ስጥ')}
                      aria-label={allGranted ? `Revoke ${group.label}` : `Grant ${group.label}`}
                    />
                  </div>
                </header>
                <div className="hx-perm-rows">
                  {group.actions.map((action) => {
                    const rule = rules.find((item) => item.resource === group.resource && item.action === action.code)
                    // EDIT_PAST is a yes/no correction right; MANAGE_ALL is a
                    // tenant-wide switch. Neither carries a data scope.
                    const tenantWide = action.code === 'MANAGE_ALL' || WORKSPACE_WIDE.has(group.resource)
                    const isCheckbox = action.code === 'EDIT_PAST' || tenantWide
                    const wideTag =
                      action.code === 'MANAGE_ALL'
                        ? lab('Every sub-city', 'ሁሉም ክፍለ ከተማ')
                        : lab('Workspace-wide', 'ለመላው የስራ ቦታ')
                    return (
                      <div key={action.code} className={`hx-perm-row ${rule ? 'is-granted' : ''} ${isCheckbox ? 'is-checkbox' : ''}`}>
                        <div className="hx-perm-toggle-cell">
                          {isCheckbox ? (
                            <label
                              className="hx-perm-checkbox"
                              title={rule ? lab('Revoke permission', 'ፈቃዱን አንሳ') : lab('Grant permission', 'ፈቃድ ስጥ')}
                            >
                              <input
                                type="checkbox"
                                checked={Boolean(rule)}
                                disabled={!canEditActive}
                                onChange={(event) =>
                                  setRule(
                                    group.resource,
                                    action.code,
                                    event.target.checked
                                      ? tenantWide
                                        ? 'ALL_CLUSTERS'
                                        : siblingScope(group.resource)
                                      : '',
                                  )
                                }
                                aria-label={`${action.label || action.code} permission`}
                              />
                              <span className="hx-perm-checkbox-box" aria-hidden="true">
                                {rule ? <Check size={12} strokeWidth={3} /> : null}
                              </span>
                            </label>
                          ) : (
                            <Switch
                              checked={Boolean(rule)}
                              disabled={!canEditActive}
                              onCheckedChange={(checked) =>
                                setRule(group.resource, action.code, checked ? 'ALL_CLUSTERS' : '')
                              }
                              title={rule ? lab('Revoke permission', 'ፈቃዱን አንሳ') : lab('Grant permission', 'ፈቃድ ስጥ')}
                              aria-label={`${action.label || action.code} toggle`}
                            />
                          )}
                        </div>
                        <span className="hx-perm-action">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <b>{action.label || (ACTION_TEXT[action.code] ?? action.code)}</b>
                            <code>{action.code}</code>
                            {isCheckbox && (
                              <em className="hx-perm-tag">
                                {tenantWide ? wideTag : lab('Checked', 'ምልክት ተደርጓል')}
                              </em>
                            )}
                          </div>
                          {action.hint && <small className="hx-perm-hint">{action.hint}</small>}
                        </span>
                        <div className="hx-perm-scope-cell">
                          {tenantWide ? (
                            <span className="hx-muted" style={{ fontSize: 11 }}>
                              {action.code === 'MANAGE_ALL'
                                ? lab('Tenant-wide · every sub-city', 'በሁሉም ክፍለ ከተማ')
                                : lab('Tenant-wide · every cluster and office', 'ለሁሉም ክላስተርና ጽ/ቤት')}
                            </span>
                          ) : (
                            <div className="hx-scope-pills" role="group" aria-label={`${group.label} ${action.code} scope`}>
                              {SCOPES.map((scope) => {
                                const isPicked = rule?.scope === scope
                                return (
                                  <button
                                    key={scope}
                                    type="button"
                                    className={`hx-scope-pill is-${scope} ${isPicked ? 'is-picked' : !rule ? 'is-inactive' : ''}`}
                                    disabled={!canEditActive}
                                    aria-pressed={isPicked}
                                    title={scopes[scope].long}
                                    onClick={() => setRule(group.resource, action.code, isPicked ? '' : scope)}
                                  >
                                    {scopes[scope].short}
                                  </button>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </section>
            )
          })}
          {!groups.length && (
            <div className="hx-empty-card is-compact">
              <Search size={18} />
              <p>{lab('No action matches that search.', 'ከፍለጋው ጋር የሚዛመድ ተግባር የለም።')}</p>
            </div>
          )}

          {groups.length > GROUP_PAGE_SIZE && (
            <div className="hx-pagination-shell" style={{ margin: '14px 0 20px 0' }}>
              <Pagination
                count={groups.length}
                limit={GROUP_PAGE_SIZE}
                offset={groupOffset}
                onOffsetChange={setGroupOffset}
                locale={locale}
                itemLabel={lab('permission areas', 'የፈቃድ ክፍሎች')}
              />
            </div>
          )}
        </div>

        <footer className={`hx-save-bar ${dirty ? 'is-dirty' : ''}`}>
          <div className="hx-save-copy">
            <strong>
              {granted} / {totalActions} {lab('rules granted', 'ደንቦች ተሰጥተዋል')}
            </strong>
            <span>
              {dirty
                ? lab('Unsaved changes on this role.', 'በዚህ ሚና ላይ ያልተቀመጡ ለውጦች አሉ።')
                : lab('Everything on screen is saved.', 'በስክሪኑ ላይ ያለው ሁሉ ተቀምጧል።')}
            </span>
          </div>
          <div className="hx-save-actions">
            <button
              className="hx-btn hx-btn-ghost"
              onClick={() =>
                setDrafts((current) => {
                  const next = { ...current }
                  delete next[activeRole.id]
                  return next
                })
              }
              disabled={!dirty}
            >
              <RotateCcw size={14} /> {lab('Reset', 'ቀልብስ')}
            </button>
            <button
              className="hx-btn hx-btn-primary"
              onClick={persist}
              disabled={!canEditActive || !dirty || saving}
              title={manageBlock ? lockHint : undefined}
            >
              <Save size={14} /> {saving ? lab('Saving…', 'በማስቀመጥ…') : lab('Save rules', 'ደንቦችን አስቀምጥ')}
            </button>
          </div>
        </footer>
      </article>

      {/* Create Role Modal */}
      {createModalOpen && (
        <div className="hx-modal-overlay" onClick={() => setCreateModalOpen(false)}>
          <div className="hx-modal" onClick={(e) => e.stopPropagation()}>
            <div className="hx-modal-head">
              <div>
                <h3>{lab('Create new role', 'አዲስ ሚና ፍጠር')}</h3>
                <p>{lab('Define a custom role with scoped permissions.', 'ብጁ ሚና ይፍጠሩና ፈቃዶቹን ያዘጋጁ።')}</p>
              </div>
              <button
                type="button"
                className="hx-modal-close"
                onClick={() => setCreateModalOpen(false)}
                aria-label={lab('Close', 'ዝጋ')}
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateRole}>
              <div className="hx-modal-body">
                <div className="hx-form-row">
                  <div className="hx-form-field">
                    <label>{lab('Role name (English) *', 'የሚና ስም (እንግሊዝኛ) *')}</label>
                    <input
                      required
                      placeholder={lab('e.g. Planning Officer', 'ምሳሌ የእቅድ ኦፊሰር')}
                      value={newRoleName}
                      onChange={(e) => {
                        setNewRoleName(e.target.value)
                        if (!newRoleInitials) {
                          const words = e.target.value.trim().split(/\s+/)
                          setNewRoleInitials(words.map((w) => w[0]).join('').slice(0, 4).toUpperCase())
                        }
                      }}
                    />
                  </div>
                  <div className="hx-form-field">
                    <label>{lab('Initials (max 4)', 'ምህጻረ ቃል (እስከ 4)')}</label>
                    <input
                      maxLength={4}
                      placeholder="PO"
                      value={newRoleInitials}
                      onChange={(e) => setNewRoleInitials(e.target.value.toUpperCase())}
                    />
                  </div>
                </div>

                <div className="hx-form-field">
                  <label>{lab('Role name (Amharic)', 'የሚና ስም (አማርኛ)')}</label>
                  <input
                    placeholder="ምሳሌ፡ የእቅድ ኦፊሰር"
                    value={newRoleNameAm}
                    onChange={(e) => setNewRoleNameAm(e.target.value)}
                  />
                </div>

                <div className="hx-form-field">
                  <label>{lab('Description', 'መግለጫ')}</label>
                  <textarea
                    placeholder={lab('Describe responsibilities of this role…', 'የዚህን ሚና ኃላፊነቶች ይግለጹ…')}
                    value={newRoleDescription}
                    onChange={(e) => setNewRoleDescription(e.target.value)}
                  />
                </div>

                <div className="hx-form-field">
                  <label>{lab('Starting permissions', 'የመነሻ ፈቃዶች')}</label>
                  <select
                    value={String(cloneFromId)}
                    onChange={(e) => setCloneFromId(e.target.value === 'empty' ? 'empty' : Number(e.target.value))}
                  >
                    <option value="empty">{lab('Blank (configure rules from scratch)', 'ባዶ (ፈቃዶችን ከባዶ ማዘጋጀት)')}</option>
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {lab(`Copy from ${r.name} (${r.rules.length} rules)`, `ከ${r.name} ቅዳ (${r.rules.length} ደንቦች)`)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="hx-modal-foot">
                <button
                  type="button"
                  className="hx-btn hx-btn-ghost"
                  onClick={() => setCreateModalOpen(false)}
                >
                  {lab('Cancel', 'ሰርዝ')}
                </button>
                <button
                  type="submit"
                  className="hx-btn hx-btn-primary"
                  disabled={isCreating || !newRoleName.trim()}
                >
                  {isCreating ? lab('Creating…', 'በመፍጠር ላይ…') : lab('Create role', 'ሚና ፍጠር')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Role Modal */}
      {editModalOpen && (
        <div className="hx-modal-overlay" onClick={() => setEditModalOpen(false)}>
          <div className="hx-modal" onClick={(e) => e.stopPropagation()}>
            <div className="hx-modal-head">
              <div>
                <h3>{lab('Edit role', 'ሚና አርትዕ')}</h3>
                <p>{activeRole.name}</p>
              </div>
              <button
                type="button"
                className="hx-modal-close"
                onClick={() => setEditModalOpen(false)}
                aria-label={lab('Close', 'ዝጋ')}
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleUpdateRole}>
              <div className="hx-modal-body">
                <div className="hx-form-row">
                  <div className="hx-form-field">
                    <label>{lab('Role name (English) *', 'የሚና ስም (እንግሊዝኛ) *')}</label>
                    <input
                      required
                      value={editRoleName}
                      onChange={(e) => setEditRoleName(e.target.value)}
                    />
                  </div>
                  <div className="hx-form-field">
                    <label>{lab('Initials', 'ምህጻረ ቃል')}</label>
                    <input
                      maxLength={4}
                      value={editRoleInitials}
                      onChange={(e) => setEditRoleInitials(e.target.value.toUpperCase())}
                    />
                  </div>
                </div>

                <div className="hx-form-field">
                  <label>{lab('Role name (Amharic)', 'የሚና ስም (አማርኛ)')}</label>
                  <input
                    value={editRoleNameAm}
                    onChange={(e) => setEditRoleNameAm(e.target.value)}
                  />
                </div>

                <div className="hx-form-field">
                  <label>{lab('Description', 'መግለጫ')}</label>
                  <textarea
                    value={editRoleDescription}
                    onChange={(e) => setEditRoleDescription(e.target.value)}
                  />
                </div>
              </div>
              <div className="hx-modal-foot">
                <button
                  type="button"
                  className="hx-btn hx-btn-ghost"
                  onClick={() => setEditModalOpen(false)}
                >
                  {lab('Cancel', 'ሰርዝ')}
                </button>
                <button
                  type="submit"
                  className="hx-btn hx-btn-primary"
                  disabled={isUpdating || !editRoleName.trim()}
                >
                  {isUpdating ? lab('Saving…', 'በማስቀመጥ ላይ…') : lab('Save changes', 'ለውጦችን አስቀምጥ')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Role Modal */}
      {deleteModalOpen && (
        <div className="hx-modal-overlay" onClick={() => setDeleteModalOpen(false)}>
          <div className="hx-modal" onClick={(e) => e.stopPropagation()}>
            <div className="hx-modal-head">
              <div>
                <h3 style={{ color: 'var(--hx-rose)' }}>{lab('Delete role', 'ሚና አጥፋ')}</h3>
                <p>{activeRole.name}</p>
              </div>
              <button
                type="button"
                className="hx-modal-close"
                onClick={() => setDeleteModalOpen(false)}
                aria-label={lab('Close', 'ዝጋ')}
              >
                <X size={16} />
              </button>
            </div>
            <div className="hx-modal-body">
              {activeRole.member_count > 0 ? (
                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                  <AlertCircle size={20} color="var(--hx-rose)" style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <strong>{lab('Cannot delete this role', 'ይህን ሚና መሰረዝ አይቻልም')}</strong>
                    <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--hx-ink-2)' }}>
                      {lab(
                        `There are currently ${activeRole.member_count} member(s) assigned to this role. Please reassign them to another role before deleting.`,
                        `በአሁኑ ጊዜ ${activeRole.member_count} አባል(ቶች) ለዚህ ሚና ተመድበዋል። ከመሰረዝዎ በፊት ወደ ሌላ ሚና ይመድቧቸው።`,
                      )}
                    </p>
                  </div>
                </div>
              ) : (
                <p style={{ margin: 0, fontSize: 14 }}>
                  {lab(
                    `Are you sure you want to permanently delete the "${activeRole.name}" role? All permission rules configured for it will be removed.`,
                    `በእርግጥ "${activeRole.name}" ሚናን በቋሚነት መሰረዝ ይፈልጋሉ? የተዋቀሩት ሁሉም የፈቃድ ደንቦች ይወገዳሉ።`,
                  )}
                </p>
              )}
            </div>
            <div className="hx-modal-foot">
              <button
                type="button"
                className="hx-btn hx-btn-ghost"
                onClick={() => setDeleteModalOpen(false)}
              >
                {lab('Cancel', 'ሰርዝ')}
              </button>
              {activeRole.member_count === 0 && (
                <button
                  type="button"
                  className="hx-btn hx-btn-danger"
                  disabled={isDeleting}
                  onClick={handleDeleteRole}
                >
                  {isDeleting ? lab('Deleting…', 'በማጥፋት ላይ…') : lab('Confirm delete', 'አጥፋ')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function PlusMark() {
  return (
    <svg width="13" height="13" viewBox="0 0 13 13" aria-hidden="true">
      <path d="M6.5 1v11M1 6.5h11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}
