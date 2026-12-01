import React, { Fragment } from 'react'
import {
  Check,
  LockKeyhole,
  LockOpen,
  Pencil,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react'
import { localizedText, makeLab } from '@/i18n'
import type { Locale } from '@/i18n'
import { Switch } from '@/components/ui/switch'
import type { Bootstrap, RoleDefinition, WorkspaceUser } from '@/lib/schemas'

export interface AssignmentDraft {
  role_id: number
  office_id: number | null
  cluster_ids: number[]
}

export interface PersonCardProps {
  user: WorkspaceUser
  locale: Locale
  bootstrap: Bootstrap
  roles: RoleDefinition[]
  draft: AssignmentDraft
  dirty: boolean
  canManageUsers: boolean
  canDeleteThis: boolean
  canUnlockUser: boolean
  selfLocked: boolean
  isSuperAdmin: boolean
  unlockingId: number | null
  busy: number | null
  onPatch: (change: Partial<AssignmentDraft>) => void
  onRevert: () => void
  onPersist: () => Promise<void>
  onUnlock: () => Promise<void>
  onUpdateActive: (active: boolean) => Promise<void>
  onEdit: () => void
  onDelete: () => void
}

export function PersonCard({
  user,
  locale,
  bootstrap,
  roles,
  draft,
  dirty,
  canManageUsers,
  canDeleteThis,
  canUnlockUser,
  selfLocked,
  unlockingId,
  busy,
  onPatch,
  onRevert,
  onPersist,
  onUnlock,
  onUpdateActive,
  onEdit,
  onDelete,
}: PersonCardProps) {
  const lab = makeLab(locale)

  const scopedOffices = bootstrap.offices.filter(
    (office) => !user.subcity_id || office.subcity_id === user.subcity_id,
  )
  const scopedClusters = bootstrap.clusters.filter(
    (cluster) => !user.subcity_id || cluster.subcity_id === user.subcity_id,
  )
  const clusterSubcities = [...new Set(scopedClusters.map((cluster) => cluster.subcity))]

  return (
    <article className={`hx-person-card ${dirty ? 'is-dirty' : ''} ${user.is_active ? '' : 'is-inactive'}`}>
      <header className="hx-person-card-head">
        <span className="hx-avatar">{user.initials}</span>
        <div className="hx-person-card-id">
          <strong>
            {user.name}
            {user.is_superuser && <em className="hx-super-tag">{lab('superuser', 'ልዩ ተጠቃሚ')}</em>}
            {user.assignments.length > 1 && <em className="hx-more-tag">+{user.assignments.length - 1}</em>}
          </strong>
          <small>
            @{user.username}
            {user.email ? ` · ${user.email}` : ''}
            {user.subcity ? ` · ${user.subcity}` : ''}
          </small>
        </div>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <Switch
            size="sm"
            checked={user.is_active}
            disabled={!canManageUsers || user.is_superuser || user.id === bootstrap.user.id}
            onCheckedChange={onUpdateActive}
            title={user.is_active ? lab('Deactivate user', 'ተጠቃሚ አቦዝን') : lab('Activate user', 'ተጠቃሚ አንቃ')}
            aria-label={`${user.name} active status`}
          />
          <span className={`hx-user-status ${user.is_active ? 'is-active' : 'is-inactive'}`}>
            <span className="hx-user-status-dot" />
            {user.is_active ? lab('Active', 'ንቁ') : lab('Inactive', 'የቦዘነ')}
          </span>
          {user.is_locked && (
            <span
              className="hx-user-status is-locked"
              title={lab(
                'Locked after too many wrong passwords. Unlocking clears the wait.',
                'ብዙ የተሳሳቱ መግቢያ ቃላት ስለተሞከሩ ተቆልፏል። መክፈት የመጠበቂያ ጊዜውን ያስወግዳል።',
              )}
            >
              <LockKeyhole size={11} /> {lab('Locked', 'ተቆልፏል')}
            </span>
          )}
        </div>
      </header>

      {user.is_locked && canUnlockUser && (
        <div className="hx-person-card-unlock">
          <button
            type="button"
            className="hx-btn hx-btn-outline hx-btn-tiny"
            onClick={onUnlock}
            disabled={unlockingId === user.id}
            title={lab('Unlock account', 'መለያ ክፈት')}
          >
            {unlockingId === user.id ? (
              <RotateCcw size={12} className="hx-spin" />
            ) : (
              <LockOpen size={12} />
            )}
            {lab('Unlock account', 'መለያ ክፈት')}
          </button>
        </div>
      )}

      <div className="hx-person-card-fields">
        <label>
          <span>{lab('Role', 'ሚና')}</span>
          <select
            value={draft.role_id}
            aria-label={`${user.name} role`}
            disabled={selfLocked}
            title={selfLocked ? lab('You cannot change your own role and access.', 'የራስዎን ሚናና ፈቃድ መቀየር አይችሉም።') : undefined}
            onChange={(event) => onPatch({ role_id: Number(event.target.value) })}
          >
            {roles.map((role) => (
              <option key={role.id} value={role.id}>
                {localizedText(role.translations, 'name', locale, role.name, role.name_am)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>{lab('Office', 'ጽ/ቤት')}</span>
          <select
            value={draft.office_id ?? ''}
            aria-label={`${user.name} office`}
            disabled={selfLocked}
            title={selfLocked ? lab('You cannot change your own role and access.', 'የራስዎን ሚናና ፈቃድ መቀየር አይችሉም።') : undefined}
            onChange={(event) =>
              onPatch({
                office_id: event.target.value === '' ? null : Number(event.target.value),
              })
            }
          >
            <option value="">{lab('No office', 'ጽ/ቤት የለም')}</option>
            {scopedOffices.map((office) => (
              <option key={office.id} value={office.id}>
                {localizedText(office.translations, 'name', locale, office.name, office.name_am)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="hx-person-card-clusters">
        <span className="hx-person-card-label">{lab('Clusters', 'ክላስተሮች')}</span>
        <div className="hx-cluster-picks">
          {clusterSubcities.map((subcityName) => (
            <Fragment key={subcityName}>
              {clusterSubcities.length > 1 && (
                <span
                  style={{
                    flexBasis: '100%',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    color: 'var(--hx-muted)',
                    letterSpacing: '0.04em',
                    marginTop: 4,
                  }}
                >
                  {subcityName}
                </span>
              )}
              {scopedClusters
                .filter((cluster) => cluster.subcity === subcityName)
                .map((cluster) => {
                  const on = draft.cluster_ids.includes(cluster.id)
                  return (
                    <button
                      key={cluster.id}
                      type="button"
                      disabled={selfLocked}
                      className={`hx-chip ${on ? 'is-on' : ''}`}
                      onClick={() =>
                        onPatch({
                          cluster_ids: on
                            ? draft.cluster_ids.filter((id) => id !== cluster.id)
                            : [...draft.cluster_ids, cluster.id],
                        })
                      }
                    >
                      <i className={`hx-cluster-swatch color-${cluster.color}`} />
                      {localizedText(cluster.translations, 'name', locale, cluster.name, cluster.name_am)}
                    </button>
                  )
                })}
            </Fragment>
          ))}
          {!scopedClusters.length && (
            <span className="hx-muted">{lab('No clusters match this office.', 'ለዚህ ጽ/ቤት ምንም ክላስተር አልተገኘም።')}</span>
          )}
        </div>
      </div>

      <footer className="hx-person-card-foot">
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          {canManageUsers && (
            <button
              type="button"
              className="hx-btn hx-btn-ghost hx-btn-small"
              onClick={onEdit}
              title={lab('Edit user details', 'የተጠቃሚ ዝርዝር አርትዕ')}
            >
              <Pencil size={12} /> {lab('Edit', 'አርትዕ')}
            </button>
          )}
          {canDeleteThis && (
            <button
              type="button"
              className="hx-btn hx-btn-ghost hx-btn-small hx-btn-icon-danger"
              onClick={onDelete}
              title={lab('Delete user', 'ተጠቃሚ አጥፋ')}
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>

        <div style={{ display: 'flex', gap: '6px', marginLeft: 'auto' }}>
          {dirty ? (
            <>
              <button
                type="button"
                className="hx-btn hx-btn-ghost hx-btn-small"
                onClick={onRevert}
                disabled={busy === user.id}
              >
                <RotateCcw size={13} /> {lab('Revert', 'መልስ')}
              </button>
              <button
                type="button"
                className="hx-btn hx-btn-primary hx-btn-small"
                onClick={onPersist}
                disabled={busy === user.id}
              >
                <Save size={13} /> {busy === user.id ? lab('Saving…', 'በማስቀመጥ…') : lab('Save', 'አስቀምጥ')}
              </button>
            </>
          ) : (
            <span className="hx-pill is-approved">
              <Check size={11} /> {lab('Saved', 'ተቀምጧል')}
            </span>
          )}
        </div>
      </footer>
    </article>
  )
}
