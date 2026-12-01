import React from 'react'
import { X } from 'lucide-react'
import { localizedText, makeLab } from '@/i18n'
import type { Locale } from '@/i18n'
import { Switch } from '@/components/ui/switch'
import type { Bootstrap, RoleDefinition, SubCityInfo, WorkspaceUser } from '@/lib/schemas'

export interface CreateUserModalProps {
  locale: Locale
  bootstrap: Bootstrap
  roles: RoleDefinition[]
  subcities: SubCityInfo[]
  open: boolean
  onClose: () => void
  isCreating: boolean
  username: string
  setUsername: (val: string) => void
  password: string
  setPassword: (val: string) => void
  name: string
  setName: (val: string) => void
  email: string
  setEmail: (val: string) => void
  subcityId: number | null
  setSubcityId: (val: number | null) => void
  officeId: number | null
  setOfficeId: (val: number | null) => void
  roleId: number | null
  setRoleId: (val: number | null) => void
  clusterIds: number[]
  setClusterIds: (val: number[]) => void
  isActive: boolean
  setIsActive: (val: boolean) => void
  onSubmit: (e: React.FormEvent) => void
}

export function CreateUserModal({
  locale,
  bootstrap,
  roles,
  subcities,
  open,
  onClose,
  isCreating,
  username,
  setUsername,
  password,
  setPassword,
  name,
  setName,
  email,
  setEmail,
  subcityId,
  setSubcityId,
  officeId,
  setOfficeId,
  roleId,
  setRoleId,
  clusterIds,
  setClusterIds,
  isActive,
  setIsActive,
  onSubmit,
}: CreateUserModalProps) {
  const lab = makeLab(locale)

  if (!open) return null

  return (
    <div className="hx-modal-overlay" onClick={onClose}>
      <div className="hx-modal" onClick={(e) => e.stopPropagation()}>
        <div className="hx-modal-head">
          <div>
            <h3>{lab('Add user account', 'የተጠቃሚ መለያ ጨምር')}</h3>
            <p>{lab('Create a new workspace account and assign initial access.', 'አዲስ የስራ ቦታ መለያ ይፍጠሩ እና የመጀመሪያ መዳረሻ ይስጡ።')}</p>
          </div>
          <button type="button" className="hx-modal-close" onClick={onClose} aria-label={lab('Close', 'ዝጋ')}>
            <X size={16} />
          </button>
        </div>
        <form onSubmit={onSubmit}>
          <div className="hx-modal-body">
            <div className="hx-form-row">
              <div className="hx-form-field">
                <label>{lab('Username', 'የተጠቃሚ ስም')} *</label>
                <input
                  required
                  placeholder="e.g. jdoe"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>
              <div className="hx-form-field">
                <label>{lab('Initial password', 'የመጀመሪያ የይለፍ ቃል')} *</label>
                <input
                  type="text"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>

            <div className="hx-form-row">
              <div className="hx-form-field">
                <label>{lab('Full name', 'ሙሉ ስም')}</label>
                <input
                  placeholder="e.g. John Doe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="hx-form-field">
                <label>{lab('Email', 'ኢሜይል')}</label>
                <input
                  type="email"
                  placeholder="e.g. user@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="hx-form-row">
              <div className="hx-form-field">
                <label>{lab('Sub-city', 'ክፍለ ከተማ')}</label>
                <select
                  value={subcityId ?? ''}
                  onChange={(e) => {
                    const next = e.target.value ? Number(e.target.value) : null
                    setSubcityId(next)
                    const office = bootstrap.offices.find((o) => o.id === officeId)
                    if (office && next && office.subcity_id !== next) setOfficeId(null)
                    setClusterIds([])
                  }}
                >
                  {!bootstrap.user.subcity_id && (
                    <option value="">{lab('Tenant-wide (no container)', 'ለጠቅላላ ክልል (መያዣ የለም)')}</option>
                  )}
                  {subcities.map((subcity) => (
                    <option key={subcity.id} value={subcity.id}>
                      {localizedText(subcity.translations, 'name', locale, subcity.name, subcity.name_am)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="hx-form-field">
                <label>{lab('Office', 'ጽ/ቤት')}</label>
                <select
                  value={officeId ?? ''}
                  onChange={(e) => setOfficeId(e.target.value ? Number(e.target.value) : null)}
                >
                  <option value="">{lab('No office', 'ጽ/ቤት የለም')}</option>
                  {bootstrap.offices
                    .filter((o) => !subcityId || o.subcity_id === subcityId)
                    .map((o) => (
                      <option key={o.id} value={o.id}>
                        {localizedText(o.translations, 'name', locale, o.name, o.name_am)}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="hx-form-field">
              <label>{lab('Initial role', 'የመጀመሪያ ሚና')}</label>
              <select
                value={roleId ?? ''}
                onChange={(e) => setRoleId(e.target.value ? Number(e.target.value) : null)}
              >
                {roles.map((role) => (
                  <option key={role.id} value={role.id}>
                    {localizedText(role.translations, 'name', locale, role.name, role.name_am)}
                  </option>
                ))}
              </select>
            </div>

            <div className="hx-form-field">
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                <Switch
                  checked={isActive}
                  onCheckedChange={setIsActive}
                  aria-label={lab('Account is active (can sign in)', 'መለያው ንቁ ነው (መግባት ይችላል)')}
                />
                <span>{lab('Account is active (can sign in)', 'መለያው ንቁ ነው (መግባት ይችላል)')}</span>
              </label>
            </div>
          </div>

          <div className="hx-modal-foot">
            <button type="button" className="hx-btn hx-btn-ghost" onClick={onClose}>
              {lab('Cancel', 'ሰርዝ')}
            </button>
            <button
              type="submit"
              className="hx-btn hx-btn-primary"
              disabled={isCreating || !username.trim() || !password}
            >
              {isCreating ? lab('Creating…', 'በመፍጠር ላይ…') : lab('Create user', 'ተጠቃሚ ፍጠር')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export interface EditUserModalProps {
  locale: Locale
  bootstrap: Bootstrap
  subcities: SubCityInfo[]
  open: boolean
  selectedUser: WorkspaceUser | null
  onClose: () => void
  isUpdating: boolean
  editName: string
  setEditName: (val: string) => void
  editEmail: string
  setEditEmail: (val: string) => void
  editSubcityId: number | null
  setEditSubcityId: (val: number | null) => void
  editOfficeId: number | null
  setEditOfficeId: (val: number | null) => void
  editPassword: string
  setEditPassword: (val: string) => void
  editIsActive: boolean
  setEditIsActive: (val: boolean) => void
  onSubmit: (e: React.FormEvent) => void
}

export function EditUserModal({
  locale,
  bootstrap,
  subcities,
  open,
  selectedUser,
  onClose,
  isUpdating,
  editName,
  setEditName,
  editEmail,
  setEditEmail,
  editSubcityId,
  setEditSubcityId,
  editOfficeId,
  setEditOfficeId,
  editPassword,
  setEditPassword,
  editIsActive,
  setEditIsActive,
  onSubmit,
}: EditUserModalProps) {
  const lab = makeLab(locale)

  if (!open || !selectedUser) return null

  return (
    <div className="hx-modal-overlay" onClick={onClose}>
      <div className="hx-modal" onClick={(e) => e.stopPropagation()}>
        <div className="hx-modal-head">
          <div>
            <h3>{lab('Edit user', 'ተጠቃሚ አርትዕ')}</h3>
            <p>@{selectedUser.username}</p>
          </div>
          <button type="button" className="hx-modal-close" onClick={onClose} aria-label={lab('Close', 'ዝጋ')}>
            <X size={16} />
          </button>
        </div>
        <form onSubmit={onSubmit}>
          <div className="hx-modal-body">
            <div className="hx-form-field">
              <label>{lab('Full name', 'ሙሉ ስም')}</label>
              <input value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>

            <div className="hx-form-field">
              <label>{lab('Email', 'ኢሜይል')}</label>
              <input type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} />
            </div>

            <div className="hx-form-field">
              <label>{lab('Sub-city', 'ክፍለ ከተማ')}</label>
              <select
                value={editSubcityId ?? ''}
                onChange={(e) => {
                  const next = e.target.value ? Number(e.target.value) : null
                  setEditSubcityId(next)
                  const office = bootstrap.offices.find((o) => o.id === editOfficeId)
                  if (office && next && office.subcity_id !== next) setEditOfficeId(null)
                }}
              >
                {!bootstrap.user.subcity_id && (
                  <option value="">{lab('Tenant-wide (no container)', 'ለጠቅላላ ክልል (መያዣ የለም)')}</option>
                )}
                {subcities.map((subcity) => (
                  <option key={subcity.id} value={subcity.id}>
                    {localizedText(subcity.translations, 'name', locale, subcity.name, subcity.name_am)}
                  </option>
                ))}
              </select>
            </div>

            <div className="hx-form-field">
              <label>{lab('Office', 'ጽ/ቤት')}</label>
              <select
                value={editOfficeId ?? ''}
                onChange={(e) => setEditOfficeId(e.target.value ? Number(e.target.value) : null)}
              >
                <option value="">{lab('No office', 'ጽ/ቤት የለም')}</option>
                {bootstrap.offices
                  .filter((o) => !editSubcityId || o.subcity_id === editSubcityId)
                  .map((o) => (
                    <option key={o.id} value={o.id}>
                      {localizedText(o.translations, 'name', locale, o.name, o.name_am)}
                    </option>
                  ))}
              </select>
            </div>

            <div className="hx-form-field">
              <label>{lab('Reset password', 'የይለፍ ቃል ቀይር')}</label>
              <input
                type="text"
                placeholder={lab('Leave blank to keep current password', 'የአሁኑን የይለፍ ቃል ለማቆየት ባዶ ይተዉት')}
                value={editPassword}
                onChange={(e) => setEditPassword(e.target.value)}
              />
            </div>

            <div className="hx-form-field">
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                <Switch
                  checked={editIsActive}
                  onCheckedChange={setEditIsActive}
                  aria-label={lab('Account is active', 'መለያው ንቁ ነው')}
                />
                <span>{lab('Account is active', 'መለያው ንቁ ነው')}</span>
              </label>
            </div>
          </div>

          <div className="hx-modal-foot">
            <button type="button" className="hx-btn hx-btn-ghost" onClick={onClose}>
              {lab('Cancel', 'ሰርዝ')}
            </button>
            <button type="submit" className="hx-btn hx-btn-primary" disabled={isUpdating}>
              {isUpdating ? lab('Saving…', 'በማስቀመጥ ላይ…') : lab('Save changes', 'ለውጦችን አስቀምጥ')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export interface DeleteUserModalProps {
  locale: Locale
  open: boolean
  selectedUser: WorkspaceUser | null
  onClose: () => void
  isDeleting: boolean
  onConfirm: () => void
}

export function DeleteUserModal({
  locale,
  open,
  selectedUser,
  onClose,
  isDeleting,
  onConfirm,
}: DeleteUserModalProps) {
  const lab = makeLab(locale)

  if (!open || !selectedUser) return null

  return (
    <div className="hx-modal-overlay" onClick={onClose}>
      <div className="hx-modal" onClick={(e) => e.stopPropagation()}>
        <div className="hx-modal-head">
          <div>
            <h3 style={{ color: 'var(--hx-rose)' }}>{lab('Delete user account', 'የተጠቃሚ መለያ ሰርዝ')}</h3>
            <p>@{selectedUser.username}</p>
          </div>
          <button type="button" className="hx-modal-close" onClick={onClose} aria-label={lab('Close', 'ዝጋ')}>
            <X size={16} />
          </button>
        </div>
        <div className="hx-modal-body">
          <p style={{ margin: 0, fontSize: 14 }}>
            {lab(
              `Are you sure you want to permanently delete the account for ${selectedUser.name} (@${selectedUser.username})? This action cannot be undone.`,
              `በእርግጥ የ${selectedUser.name} (@${selectedUser.username}) መለያን በቋሚነት መሰረዝ ይፈልጋሉ? ይህ ተግባር ሊቀለበስ አይችልም።`,
            )}
          </p>
        </div>
        <div className="hx-modal-foot">
          <button type="button" className="hx-btn hx-btn-ghost" onClick={onClose}>
            {lab('Cancel', 'ሰርዝ')}
          </button>
          <button
            type="button"
            className="hx-btn hx-btn-danger"
            disabled={isDeleting}
            onClick={onConfirm}
          >
            {isDeleting ? lab('Deleting…', 'በማጥፋት ላይ…') : lab('Delete account', 'መለያውን አጥፋ')}
          </button>
        </div>
      </div>
    </div>
  )
}
