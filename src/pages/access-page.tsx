'use client'

/**
 * Roles & access.
 *
 * Two workspaces behind one page: who may do what (the permission matrix) and
 * who holds which role (the people list). Both speak the same scope vocabulary,
 * so a grant can be read at a glance: the pill says how far a rule reaches.
 *
 * Nothing is written until the save bar is used, and every row that changed
 * says so, which makes the screen safe to explore.
 */

import { localizedText, makeLab } from '@/i18n'
import type { Locale } from '@/i18n'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Building2,
  Check,
  Globe2,
  LogOut,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { RoleScopeBuilder } from '@/components/access/role-scope-builder'
import { SubCitySettings } from '@/components/access/subcity-settings'
import { LanguageSettings } from '@/components/settings/language-settings'
import { Pagination } from '@/components/ui/pagination'
import { AccessHero } from '@/components/access/access-hero'
import { PersonCard, type AssignmentDraft } from '@/components/access/person-card'
import { CreateUserModal, DeleteUserModal, EditUserModal } from '@/components/access/user-modals'
import { useWorkspace } from '@/components/workspace-provider'
import { useListUsersQuery } from '@/api/hadaf-api'
import type { WorkspaceUser } from '@/lib/types'

type Tab = 'rules' | 'people' | 'language' | 'subcities'

const PAGE_SIZE = 25

export function AccessView({ locale }: { locale: Locale }) {
  const {
    bootstrap,
    roles,
    subcities,
    usersTotal,
    isSuperAdmin,
    can,
    signOut,
    saveUserAssignments,
    createUser,
    updateUser,
    unlockUser,
    deleteUser,
    notify,
  } = useWorkspace()

  const [tab, setTab] = useState<Tab>('rules')
  const [drafts, setDrafts] = useState<Record<number, AssignmentDraft>>({})
  const [busy, setBusy] = useState<number | null>(null)
  const [unlockingId, setUnlockingId] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<'ALL' | number>('ALL')
  const [officeFilter, setOfficeFilter] = useState<'ALL' | number>('ALL')
  const [subcityFilter, setSubcityFilter] = useState<'ALL' | number>('ALL')

  /* ---- People: filtered and paged on the server ------------------------- */

  const [offset, setOffset] = useState(0)
  const [needle, setNeedle] = useState('')

  useEffect(() => {
    const timer = window.setTimeout(() => setNeedle(search.trim()), search ? 260 : 0)
    return () => window.clearTimeout(timer)
  }, [search])

  useEffect(() => {
    setOffset(0)
  }, [needle, roleFilter, officeFilter, subcityFilter])

  const { data: peopleData, isFetching: peopleLoading } = useListUsersQuery(
    {
      search: needle || undefined,
      role: roleFilter === 'ALL' ? undefined : roleFilter,
      office: officeFilter === 'ALL' ? undefined : officeFilter,
      subcity: subcityFilter === 'ALL' ? undefined : subcityFilter,
      limit: PAGE_SIZE,
      offset,
    },
    { skip: !can('ROLE_PERMISSION', 'VIEW', 'UPDATE') },
  )
  const people = useMemo(() => peopleData?.results ?? [], [peopleData])
  const peopleCount = peopleData?.count ?? 0

  const knownUsers = useRef(new Map<number, WorkspaceUser>())

  // User management modals state
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [selectedUser, setSelectedUser] = useState<WorkspaceUser | null>(null)

  // New user form state
  const [newUsername, setNewUsername] = useState('')
  const [newPassword, setNewPassword] = useState('PlanPulse2026!')
  const [newName, setNewName] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newSubcityId, setNewSubcityId] = useState<number | null>(null)
  const [newOfficeId, setNewOfficeId] = useState<number | null>(null)
  const [newRoleId, setNewRoleId] = useState<number | null>(null)
  const [newClusterIds, setNewClusterIds] = useState<number[]>([])
  const [newIsActive, setNewIsActive] = useState(true)
  const [isCreatingUser, setIsCreatingUser] = useState(false)

  // Edit user form state
  const [editName, setEditName] = useState('')
  const [editEmail, setEditEmail] = useState('')
  const [editSubcityId, setEditSubcityId] = useState<number | null>(null)
  const [editOfficeId, setEditOfficeId] = useState<number | null>(null)
  const [editIsActive, setEditIsActive] = useState(true)
  const [editPassword, setEditPassword] = useState('')
  const [isUpdatingUser, setIsUpdatingUser] = useState(false)
  const [isDeletingUser, setIsDeletingUser] = useState(false)

  const lab = makeLab(locale)
  const canAssign = can('ROLE_PERMISSION', 'ASSIGN', 'UPDATE')
  const canManageUsers = can('ROLE_PERMISSION', 'CREATE', 'ASSIGN', 'UPDATE') || isSuperAdmin
  const canDeleteUser = can('ROLE_PERMISSION', 'DELETE', 'UPDATE') || isSuperAdmin
  const canUnlockUser = can('ROLE_PERMISSION', 'UNLOCK') || isSuperAdmin

  const draftOf = useMemo(
    () => (user: WorkspaceUser): AssignmentDraft => {
      const existing = drafts[user.id]
      if (existing) return existing
      const primary = user.assignments[0]
      return {
        role_id: primary?.role_id ?? roles[0]?.id ?? 0,
        office_id: primary?.office_id ?? user.office_id ?? null,
        cluster_ids: primary?.cluster_ids ?? [],
      }
    },
    [drafts, roles],
  )

  const isDirty = (user: WorkspaceUser): boolean => {
    if (!drafts[user.id]) return false
    const primary = user.assignments[0]
    const draft = draftOf(user)
    return (
      draft.role_id !== (primary?.role_id ?? -1) ||
      draft.office_id !== (primary?.office_id ?? null) ||
      JSON.stringify([...draft.cluster_ids].sort()) !== JSON.stringify([...(primary?.cluster_ids ?? [])].sort())
    )
  }

  const dirtyUsers = useMemo(() => {
    const dirty: WorkspaceUser[] = []
    Object.keys(drafts).forEach((key) => {
      const user = knownUsers.current.get(Number(key))
      if (user && isDirty(user)) dirty.push(user)
    })
    return dirty
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drafts, roles, people])
  const changed = dirtyUsers.length

  const grantedTotal = useMemo(() => roles.reduce((sum, role) => sum + role.rules.length, 0), [roles])
  const actionTotal = useMemo(
    () => new Set(roles.flatMap((role) => role.rules.map((rule) => `${rule.resource}:${rule.action}`))).size,
    [roles],
  )
  const myCapabilities = useMemo(
    () =>
      Object.values(bootstrap?.capabilities ?? {}).reduce(
        (sum, actions) => sum + Object.keys(actions).length,
        0,
      ),
    [bootstrap],
  )

  useEffect(() => {
    people.forEach((user) => knownUsers.current.set(user.id, user))
  }, [people])

  useEffect(() => {
    if (peopleLoading || people.length > 0 || peopleCount === 0) return
    if (offset > 0) setOffset(Math.max(0, offset - PAGE_SIZE))
  }, [people, peopleCount, peopleLoading, offset])

  function patch(userId: number, user: WorkspaceUser, change: Partial<AssignmentDraft>) {
    setDrafts((current) => ({ ...current, [userId]: { ...draftOf(user), ...change } }))
  }

  function revert(userId: number) {
    setDrafts((current) => {
      const next = { ...current }
      delete next[userId]
      return next
    })
  }

  async function unlockAccount(user: WorkspaceUser) {
    setUnlockingId(user.id)
    await unlockUser(user.id)
    setUnlockingId(null)
  }

  async function persist(user: WorkspaceUser) {
    const draft = draftOf(user)
    const rest = user.assignments
      .slice(1)
      .map((assignment) => ({
        role_id: assignment.role_id,
        office_id: assignment.office_id,
        cluster_ids: assignment.cluster_ids,
      }))
    setBusy(user.id)
    const ok = await saveUserAssignments(user.id, [draft, ...rest])
    setBusy(null)
    if (ok) revert(user.id)
  }

  async function persistAll() {
    if (!changed) return
    let failed = 0
    for (const user of dirtyUsers) {
      const draft = draftOf(user)
      const rest = user.assignments
        .slice(1)
        .map((assignment) => ({
          role_id: assignment.role_id,
          office_id: assignment.office_id,
          cluster_ids: assignment.cluster_ids,
        }))
      const ok = await saveUserAssignments(user.id, [draft, ...rest])
      if (ok) revert(user.id)
      else failed += 1
    }
    if (!failed) {
      notify(lab(`Saved ${changed} person assignment(s).`, `${changed} የተጠቃሚ ምደባዎች ተቀምጠዋል።`))
    }
  }

  function clearFilters() {
    setSearch('')
    setRoleFilter('ALL')
    setOfficeFilter('ALL')
    setSubcityFilter('ALL')
  }

  function openCreateModal() {
    setNewUsername('')
    setNewPassword('PlanPulse2026!')
    setNewName('')
    setNewEmail('')
    setNewSubcityId(bootstrap?.user.subcity_id ?? subcities[0]?.id ?? null)
    setNewOfficeId(null)
    setNewRoleId(roles[0]?.id ?? null)
    setNewClusterIds([])
    setNewIsActive(true)
    setCreateModalOpen(true)
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault()
    if (!newUsername.trim() || !newPassword) return

    setIsCreatingUser(true)
    const ok = await createUser({
      username: newUsername.trim(),
      password: newPassword,
      name: newName.trim() || undefined,
      email: newEmail.trim() || undefined,
      subcity_id: newSubcityId ?? undefined,
      office_id: newOfficeId ?? undefined,
      role_id: newRoleId ?? undefined,
      cluster_ids: newClusterIds,
      is_active: newIsActive,
    })
    setIsCreatingUser(false)
    if (ok) setCreateModalOpen(false)
  }

  function openEditModal(user: WorkspaceUser) {
    setSelectedUser(user)
    setEditName(user.name)
    setEditEmail(user.email ?? '')
    setEditSubcityId(user.subcity_id ?? null)
    setEditOfficeId(user.office_id ?? null)
    setEditIsActive(user.is_active)
    setEditPassword('')
    setEditModalOpen(true)
  }

  async function handleUpdateUser(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedUser) return

    setIsUpdatingUser(true)
    const ok = await updateUser(selectedUser.id, {
      name: editName.trim() || undefined,
      email: editEmail.trim() || undefined,
      subcity_id: editSubcityId ?? undefined,
      office_id: editOfficeId ?? undefined,
      is_active: editIsActive,
      password: editPassword.trim() || undefined,
    })
    setIsUpdatingUser(false)
    if (ok) setEditModalOpen(false)
  }

  function openDeleteModal(user: WorkspaceUser) {
    setSelectedUser(user)
    setDeleteModalOpen(true)
  }

  async function handleDeleteUser() {
    if (!selectedUser) return
    setIsDeletingUser(true)
    const ok = await deleteUser(selectedUser.id)
    setIsDeletingUser(false)
    if (ok) {
      setDeleteModalOpen(false)
      revert(selectedUser.id)
    }
  }

  if (!bootstrap) return null

  const filtered = search.trim() !== '' || roleFilter !== 'ALL' || officeFilter !== 'ALL' || subcityFilter !== 'ALL'

  return (
    <section className="hx-section">
      <div className="hx-section-head">
        <div>
          <h1>{lab('Roles & access', 'ሚና እና ፈቃድ')}</h1>
          <p>
            {lab(
              'Capabilities come from the server. The interface hides what you cannot do, and the API still enforces it on every request.',
              'ችሎታዎች ከሰርቨር ይመጣሉ። ገጹ የማይፈቀደውን ይደብቃል፤ API በየጥያቄው ላይ ያስፈጽማል።',
            )}
          </p>
        </div>
        <div className="hx-head-actions">
          {isSuperAdmin && (
            <span className="hx-pill is-approved">
              {lab('Superuser · every capability', 'ልዩ ተጠቃሚ · ሁሉም ችሎታ')}
            </span>
          )}
          <button className="hx-btn hx-btn-ghost" onClick={signOut}>
            <LogOut size={15} /> {lab('Sign out', 'ውጣ')}
          </button>
        </div>
      </div>

      <AccessHero
        locale={locale}
        bootstrap={bootstrap}
        isSuperAdmin={isSuperAdmin}
        grantedTotal={grantedTotal}
        actionTotal={actionTotal}
        myCapabilities={myCapabilities}
        can={can}
      />

      <div className="hx-access-toggle">
        <div className="hx-seg" role="tablist" aria-label={lab('Access workspaces', 'የመዳረሻ ክፍሎች')}>
          <span className={`hx-seg-thumb is-${tab}`} aria-hidden="true" />
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'rules'}
            className={tab === 'rules' ? 'is-on' : ''}
            onClick={() => setTab('rules')}
          >
            <ShieldCheck size={15} /> {lab('Permission rules', 'የፈቃድ ደንቦች')}
            <b>{roles.length}</b>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'people'}
            className={tab === 'people' ? 'is-on' : ''}
            onClick={() => setTab('people')}
          >
            <Users size={15} /> {lab('People', 'ሰዎች')}
            <b>{usersTotal}</b>
            {changed > 0 && <i className="hx-tab-dirty">{changed}</i>}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'language'}
            className={tab === 'language' ? 'is-on' : ''}
            onClick={() => setTab('language')}
          >
            <Globe2 size={15} /> {lab('Languages', 'ቋንቋዎች')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'subcities'}
            className={tab === 'subcities' ? 'is-on' : ''}
            onClick={() => setTab('subcities')}
          >
            <Building2 size={15} /> {lab('Sub-cities', 'ክፍለ ከተማዎች')}
            <b>{subcities.length}</b>
          </button>
        </div>
        <p className="hx-access-hint">
          {tab === 'rules'
            ? lab(
                'Pick a role on the left, then set how far each action reaches.',
                'በግራ በኩል ሚና ይምረጡ፣ ከዚያ የእያንዳንዱን ተግባር ወሰን ያዘጋጁ።',
              )
            : tab === 'language'
              ? lab(
                  'Register a language and translate the names this workspace stores.',
                  'ቋንቋ ይመዝግቡ እና ይህ የስራ ቦታ የሚያከማቻቸውን ስሞች ይተርጉሙ።',
                )
              : tab === 'subcities'
                ? lab(
                    'Open a new sub-city and keep every cluster, plan and person inside its own container.',
                    'አዲስ ክፍለ ከተማ ይክፈቱ፤ እያንዳንዱ ክላስተር፣ እቅድና ሰው በራሱ መያዣ ውስጥ ይቆያል።',
                  )
                : lab(
                    'Each card is one person. Change role, office or clusters, then save the card.',
                    'እያንዳንዱ ካርድ አንድ ሰው ነው። ሚና፣ ጽ/ቤት ወይም ክላስተር ይቀይሩ፣ ከዚያ ካርዱን ያስቀምጡ።',
                  )}
        </p>
      </div>

      {tab === 'rules' ? (
        <RoleScopeBuilder locale={locale} />
      ) : tab === 'language' ? (
        <LanguageSettings locale={locale} />
      ) : tab === 'subcities' ? (
        <SubCitySettings locale={locale} />
      ) : canAssign ? (
        <div className="hx-access-panel">
          <div className="hx-panel-head">
            <div>
              <h2>{lab('People & assignments', 'ሰዎች እና ምደባዎች')}</h2>
              <p>
                {lab(
                  'Choose a role, an office and the clusters a person may reach. Cards turn amber until you save them.',
                  'ሚና፣ ጽ/ቤትና ሰውው የሚደርስባቸውን ክላስተሮች ይምረጡ። እስኪያስቀምጡ ካርዶቹ ቢጫ ይሆናሉ።',
                )}
              </p>
            </div>
            <span className="hx-pill">
              {peopleCount} / {usersTotal}
            </span>
          </div>

          <div className="hx-people-bar">
            <label className="hx-search">
              <Search size={15} aria-hidden="true" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={lab('Find a person…', 'ሰው ይፈልጉ…')}
                aria-label={lab('Find a person', 'ሰው ይፈልጉ')}
              />
              {search && (
                <button type="button" onClick={() => setSearch('')} aria-label={lab('Clear search', 'ፍለጋውን አጽዳ')}>
                  <X size={14} />
                </button>
              )}
            </label>
            <label className="hx-select">
              <span>{lab('Role', 'ሚና')}</span>
              <select
                value={String(roleFilter)}
                onChange={(event) =>
                  setRoleFilter(event.target.value === 'ALL' ? 'ALL' : Number(event.target.value))
                }
              >
                <option value="ALL">{lab('Any role', 'ሁሉም ሚና')}</option>
                {roles.map((role) => (
                  <option key={role.id} value={role.id}>
                    {localizedText(role.translations, 'name', locale, role.name, role.name_am)}
                  </option>
                ))}
              </select>
            </label>
            <label className="hx-select">
              <span>{lab('Office', 'ጽ/ቤት')}</span>
              <select
                value={String(officeFilter)}
                onChange={(event) =>
                  setOfficeFilter(event.target.value === 'ALL' ? 'ALL' : Number(event.target.value))
                }
              >
                <option value="ALL">{lab('Any office', 'ሁሉም ጽ/ቤት')}</option>
                {bootstrap.offices.map((office) => (
                  <option key={office.id} value={office.id}>
                    {localizedText(office.translations, 'name', locale, office.name, office.name_am)}
                  </option>
                ))}
              </select>
            </label>
            {subcities.length > 1 && (
              <label className="hx-select">
                <span>{lab('Sub-city', 'ክፍለ ከተማ')}</span>
                <select
                  value={String(subcityFilter)}
                  onChange={(event) =>
                    setSubcityFilter(event.target.value === 'ALL' ? 'ALL' : Number(event.target.value))
                  }
                >
                  <option value="ALL">{lab('Any sub-city', 'ሁሉም ክፍለ ከተማ')}</option>
                  {subcities.map((subcity) => (
                    <option key={subcity.id} value={subcity.id}>
                      {localizedText(subcity.translations, 'name', locale, subcity.name, subcity.name_am)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {filtered && (
              <button className="hx-btn hx-btn-ghost" onClick={clearFilters}>
                <X size={14} /> {lab('Clear', 'አጽዳ')}
              </button>
            )}
            {canManageUsers && (
              <button
                type="button"
                className="hx-btn hx-btn-primary"
                style={{ marginLeft: 'auto' }}
                onClick={openCreateModal}
              >
                <UserPlus size={14} /> {lab('Add user', 'ተጠቃሚ ጨምር')}
              </button>
            )}
          </div>

          <div className="hx-person-grid">
            {people.map((user) => {
              const draft = draftOf(user)
              const dirty = isDirty(user)
              const canDeleteThis = canDeleteUser && !user.is_superuser && user.id !== bootstrap.user.id
              const selfLocked = user.id === bootstrap.user.id && !isSuperAdmin
              return (
                <PersonCard
                  key={user.id}
                  user={user}
                  locale={locale}
                  bootstrap={bootstrap}
                  roles={roles}
                  draft={draft}
                  dirty={dirty}
                  canManageUsers={canManageUsers}
                  canDeleteThis={canDeleteThis}
                  canUnlockUser={canUnlockUser}
                  selfLocked={selfLocked}
                  isSuperAdmin={isSuperAdmin}
                  unlockingId={unlockingId}
                  busy={busy}
                  onPatch={(change) => patch(user.id, user, change)}
                  onRevert={() => revert(user.id)}
                  onPersist={() => persist(user)}
                  onUnlock={() => unlockAccount(user)}
                  onUpdateActive={async (active) => {
                    await updateUser(user.id, { is_active: active })
                  }}
                  onEdit={() => openEditModal(user)}
                  onDelete={() => openDeleteModal(user)}
                />
              )
            })}
            {!people.length && (
              <div className="hx-empty-state">
                <Users size={20} />
                <p>
                  {filtered
                    ? lab('No people match this filter or search query.', 'በዚህ ማጣሪያ ወይም ፍለጋ ምንም ሰው አልተገኘም።')
                    : lab('No accounts exist in this workspace yet.', 'በዚህ የስራ ቦታ እስካሁን ምንም መለያ የለም።')}
                </p>
                {filtered && (
                  <button className="hx-btn hx-btn-ghost" onClick={clearFilters}>
                    {lab('Reset filters', 'ማጣሪያዎችን አጽዳ')}
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="hx-people-foot">
            <span className="hx-people-count">
              {lab(
                `Showing ${people.length} of ${peopleCount} person(s)`,
                `ከ${peopleCount} ሰዎች መካከል ${people.length} በመታየት ላይ`,
              )}
            </span>
            <Pagination
              count={peopleCount}
              limit={PAGE_SIZE}
              offset={offset}
              onOffsetChange={(next) => setOffset(next)}
            />
          </div>

          {changed > 0 && (
            <div className="hx-save-bar" role="region" aria-label={lab('Unsaved assignments', 'ያልተቀመጡ ምደባዎች')}>
              <span>
                <strong>
                  {changed} {lab('person card(s) have unsaved changes', 'የተጠቃሚ ካርዶች ያልተቀመጡ ለውጦች አሏቸው')}
                </strong>
                <small>{lab('Cards with changes stay highlighted.', 'ለውጥ ያላቸው ካርዶች ጎልተው ይታያሉ።')}</small>
              </span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="hx-btn hx-btn-ghost"
                  onClick={() => setDrafts({})}
                >
                  <RotateCcw size={14} /> {lab('Revert all', 'ሁሉንም መልስ')}
                </button>
                <button
                  type="button"
                  className="hx-btn hx-btn-primary"
                  onClick={persistAll}
                >
                  <Save size={14} /> {lab(`Save ${changed} changes`, `${changed} ለውጦችን አስቀምጥ`)}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : null}

      <CreateUserModal
        locale={locale}
        bootstrap={bootstrap}
        roles={roles}
        subcities={subcities}
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        isCreating={isCreatingUser}
        username={newUsername}
        setUsername={setNewUsername}
        password={newPassword}
        setPassword={setNewPassword}
        name={newName}
        setName={setNewName}
        email={newEmail}
        setEmail={setNewEmail}
        subcityId={newSubcityId}
        setSubcityId={setNewSubcityId}
        officeId={newOfficeId}
        setOfficeId={setNewOfficeId}
        roleId={newRoleId}
        setRoleId={setNewRoleId}
        clusterIds={newClusterIds}
        setClusterIds={setNewClusterIds}
        isActive={newIsActive}
        setIsActive={setNewIsActive}
        onSubmit={handleCreateUser}
      />

      <EditUserModal
        locale={locale}
        bootstrap={bootstrap}
        subcities={subcities}
        open={editModalOpen}
        selectedUser={selectedUser}
        onClose={() => setEditModalOpen(false)}
        isUpdating={isUpdatingUser}
        editName={editName}
        setEditName={setEditName}
        editEmail={editEmail}
        setEditEmail={setEditEmail}
        editSubcityId={editSubcityId}
        setEditSubcityId={setEditSubcityId}
        editOfficeId={editOfficeId}
        setEditOfficeId={setEditOfficeId}
        editPassword={editPassword}
        setEditPassword={setEditPassword}
        editIsActive={editIsActive}
        setEditIsActive={setEditIsActive}
        onSubmit={handleUpdateUser}
      />

      <DeleteUserModal
        locale={locale}
        open={deleteModalOpen}
        selectedUser={selectedUser}
        onClose={() => setDeleteModalOpen(false)}
        isDeleting={isDeletingUser}
        onConfirm={handleDeleteUser}
      />
    </section>
  )
}
