'use client'

/**
 * Sub-city containers.
 *
 * The top layer of the SaaS layout: one tenant owns many sub-cities, each
 * sub-city owns its clusters, offices, plans and people. Onboarding is a row,
 * not a deployment — which is exactly what an admin needs to sell or open a
 * new sub-city without touching code.
 *
 * Only a 'Manage all sub-cities' holder (or a super administrator) can open or
 * remove a container; a pinned administrator may still rename its own. The API
 * enforces the same rule, so the UI is a convenience here, never the boundary.
 */

import { useState } from 'react'
import { Building2, Pencil, Plus, Trash2, UserPlus, X } from 'lucide-react'

import { localizedText, makeLab } from '@/i18n'
import type { Locale } from '@/i18n'
import { Switch } from '@/components/ui/switch'
import { useWorkspace } from '@/components/workspace-provider'
import type { SubCityInfo } from '@/lib/types'

const COLORS = ['blue', 'teal', 'amber', 'violet', 'rose'] as const

interface Draft {
  name: string
  name_am: string
  code: string
  color: (typeof COLORS)[number]
}

const EMPTY: Draft = { name: '', name_am: '', code: '', color: 'blue' }

export function SubCitySettings({ locale }: { locale: Locale }) {
  const lab = makeLab(locale)
  const { subcities, roles, bootstrap, isSuperAdmin, can, saveSubCity, removeSubCity, createUser } = useWorkspace()
  // SUBCITY.MANAGE_ALL is the tenant-wide permission: its holders onboard and
  // remove containers. A pinned administrator can still rename its own one
  // through the everyday ROLE_PERMISSION write, but never reaches another.
  const managesAll = isSuperAdmin || can('SUBCITY', 'MANAGE_ALL')
  const ownsContainer = Boolean(bootstrap?.user.subcity_id) && can('ROLE_PERMISSION', 'CREATE', 'UPDATE')
  const canManage = managesAll || ownsContainer
  const mayDelete = managesAll
  const canAddAdmin = managesAll || (ownsContainer && can('ROLE_PERMISSION', 'CREATE', 'UPDATE'))

  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [busy, setBusy] = useState(false)

  const [adminForSubcity, setAdminForSubcity] = useState<SubCityInfo | null>(null)
  const [adminName, setAdminName] = useState('')
  const [adminUsername, setAdminUsername] = useState('')
  const [adminEmail, setAdminEmail] = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  const [adminBusy, setAdminBusy] = useState(false)

  const subcityAdminRole =
    roles.find((r) => r.name.toLowerCase() === 'sub-city administrator') ??
    roles.find((r) => r.name.toLowerCase().includes('sub-city')) ??
    roles.find((r) => r.name.toLowerCase().includes('central'))

  const submitAdmin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!adminForSubcity || !adminUsername.trim() || !adminPassword.trim()) return
    setAdminBusy(true)
    const ok = await createUser({
      name: adminName.trim() || adminUsername.trim(),
      username: adminUsername.trim(),
      email: adminEmail.trim(),
      password: adminPassword,
      subcity_id: adminForSubcity.id,
      role_id: subcityAdminRole?.id,
      cluster_ids: [],
      is_active: true,
    })
    setAdminBusy(false)
    if (ok) {
      setAdminForSubcity(null)
      setAdminName('')
      setAdminUsername('')
      setAdminEmail('')
      setAdminPassword('')
    }
  }

  const startNew = () => {
    setDraft(EMPTY)
    setEditing('new')
  }

  const startEdit = (row: SubCityInfo) => {
    setDraft({ name: row.name, name_am: row.name_am, code: row.code, color: (row.color as Draft['color']) ?? 'blue' })
    setEditing(row.id)
  }

  const submit = async () => {
    if (!draft.name.trim()) return
    setBusy(true)
    const body = {
      name: draft.name,
      name_am: draft.name_am,
      color: draft.color,
      ...(draft.code.trim() ? { code: draft.code } : {}),
    }
    const ok = await saveSubCity(editing === 'new' ? body : { id: editing as number, ...body })
    setBusy(false)
    if (ok) setEditing(null)
  }

  const remove = async (row: SubCityInfo) => {
    const question = lab(
      `Remove ${row.name}? Its clusters must be moved first.`,
      `${row.name} ይወገድ? መጀመሪያ ክላስተሮቹ መዛወር አለባቸው።`,
    )
    if (!window.confirm(question)) return
    await removeSubCity(row.id)
  }

  return (
    <div className="hx-access-panel">
      <div className="hx-panel-head">
        <div>
          <h2>{lab('Sub-city containers', 'የክፍለ ከተማ መያዣዎች')}</h2>
          <p>
            {lab(
              'Every cluster, office and plan belongs to one sub-city. Onboard a new one here; the rest of the workspace keeps working the same way.',
              'እያንዳንዱ ክላስተር፣ ጽ/ቤትና እቅድ የአንድ ክፍለ ከተማ ነው። አዲሱን ከዚህ ይክፈቱ፤ ሌላው የስራ ቦታ እንዳለ ይቀጥላል።',
            )}
          </p>
        </div>
        <div className="hx-saas-head-actions">
          <span className="hx-pill">{subcities.length}</span>
          {managesAll && (
            <button type="button" className="hx-btn hx-btn-primary" onClick={startNew}>
              <Plus size={14} /> {lab('Add sub-city', 'ክፍለ ከተማ ጨምር')}
            </button>
          )}
        </div>
      </div>

      {editing !== null && (
        <div className="hx-saas-form">
          <label>
            <span>{lab('Name', 'ስም')}</span>
            <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
          </label>
          <label>
            <span>{lab('Amharic name', 'የአማርኛ ስም')}</span>
            <input value={draft.name_am} onChange={(event) => setDraft({ ...draft, name_am: event.target.value })} />
          </label>
          <label>
            <span>{lab('Code', 'ኮድ')}</span>
            <input
              value={draft.code}
              placeholder={lab('auto', 'በራስሰር')}
              onChange={(event) => setDraft({ ...draft, code: event.target.value.toUpperCase() })}
            />
          </label>
          <label>
            <span>{lab('Colour', 'ቀለም')}</span>
            <select value={draft.color} onChange={(event) => setDraft({ ...draft, color: event.target.value as Draft['color'] })}>
              {COLORS.map((color) => (
                <option key={color} value={color}>
                  {lab(color.charAt(0).toUpperCase() + color.slice(1), color)}
                </option>
              ))}
            </select>
          </label>
          <div className="hx-saas-form-actions">
            <button type="button" className="hx-btn hx-btn-primary" disabled={busy} onClick={submit}>
              {busy ? lab('Saving…', 'በማስቀመጥ…') : lab('Save', 'አስቀምጥ')}
            </button>
            <button type="button" className="hx-btn hx-btn-ghost" onClick={() => setEditing(null)}>
              <X size={14} /> {lab('Cancel', 'ሰርዝ')}
            </button>
          </div>
        </div>
      )}

      <div className="hx-saas-grid">
        {subcities.map((row) => (
          <article key={row.id} className={`hx-saas-card ${row.is_active ? '' : 'is-inactive'}`}>
            <header>
              <span className={`hx-saas-badge color-${row.color}`}>
                <Building2 size={16} />
              </span>
              <div className="hx-saas-id">
                <strong>{localizedText(row.translations, 'name', locale, row.name, row.name_am)}</strong>
                <small>
                  {row.code || '—'} · {lab(`${row.cluster_count} clusters`, `${row.cluster_count} ክላስተሮች`)}
                </small>
              </div>
              <Switch
                size="sm"
                checked={row.is_active}
                disabled={!canManage}
                onCheckedChange={(active) => void saveSubCity({ id: row.id, is_active: active })}
                title={lab('Active sub-city', 'ንቁ ክፍለ ከተማ')}
                aria-label={`${row.name} active`}
              />
            </header>
            {canManage && (
              <footer>
                {canAddAdmin && (
                  <button
                    type="button"
                    className="hx-btn hx-btn-ghost hx-btn-sm"
                    style={{ fontSize: '11.5px', padding: '4px 8px' }}
                    title={lab('Add Sub-city Administrator', 'የክፍለ ከተማ አስተዳዳሪ ጨምር')}
                    onClick={() => {
                      setAdminForSubcity(row)
                      setAdminName('')
                      setAdminUsername('')
                      setAdminEmail('')
                      setAdminPassword('')
                    }}
                  >
                    <UserPlus size={12} /> {lab('Add Admin', 'አስተዳዳሪ')}
                  </button>
                )}
                <button type="button" className="hx-icon-btn" title={lab('Edit sub-city', 'ክፍለ ከተማ አርትዕ')} onClick={() => startEdit(row)}>
                  <Pencil size={12} />
                </button>
                {mayDelete && (
                  <button
                    type="button"
                    className="hx-icon-btn is-danger"
                    title={lab('Remove sub-city', 'ክፍለ ከተማ አጥፋ')}
                    onClick={() => void remove(row)}
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </footer>
            )}
          </article>
        ))}
        {!subcities.length && (
          <p className="hx-muted">
            {lab('No sub-city is visible to this account.', 'ለዚህ መለያ የሚታይ ክፍለ ከተማ የለም።')}
          </p>
        )}
      </div>

      {adminForSubcity && (
        <form className="hx-saas-form" style={{ marginTop: '14px' }} onSubmit={submitAdmin}>
          <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong>
              {lab(
                `Add Sub-city Administrator for ${adminForSubcity.name}`,
                `ለ${adminForSubcity.name} የክፍለ ከተማ አስተዳዳሪ ያክሉ`,
              )}
              {subcityAdminRole ? ` (${subcityAdminRole.name})` : ''}
            </strong>
            <button type="button" className="hx-icon-btn" onClick={() => setAdminForSubcity(null)}>
              <X size={14} />
            </button>
          </div>
          <label>
            <span>{lab('Full name', 'ሙሉ ስም')}</span>
            <input
              placeholder={lab('e.g. Abebe Bekele', 'ለምሳሌ አበበ በቀለ')}
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
            />
          </label>
          <label>
            <span>{lab('Username *', 'የተጠቃሚ ስም *')}</span>
            <input
              required
              placeholder={lab('e.g. bole_admin', 'ለምሳሌ bole_admin')}
              value={adminUsername}
              onChange={(e) => setAdminUsername(e.target.value)}
            />
          </label>
          <label>
            <span>{lab('Email', 'ኢሜይል')}</span>
            <input
              type="email"
              placeholder="admin@example.org"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
            />
          </label>
          <label>
            <span>{lab('Password *', 'የይለፍ ቃል *')}</span>
            <input
              type="password"
              required
              minLength={4}
              value={adminPassword}
              onChange={(e) => setAdminPassword(e.target.value)}
            />
          </label>
          <div className="hx-saas-form-actions">
            <button type="submit" className="hx-btn hx-btn-primary" disabled={adminBusy}>
              <UserPlus size={14} />{' '}
              {adminBusy ? lab('Creating…', 'በመፍጠር ላይ…') : lab('Create Sub-city Admin', 'አስተዳዳሪ ፍጠር')}
            </button>
            <button type="button" className="hx-btn hx-btn-ghost" onClick={() => setAdminForSubcity(null)}>
              <X size={14} /> {lab('Cancel', 'ሰርዝ')}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
