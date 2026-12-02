import { useMemo, useState } from 'react'
import { Building2, Check, MapPin, Pencil, Plus, Save, Search, X } from 'lucide-react'
import { toast } from 'sonner'

import {
  useCreateWoredaMutation,
  useSyncWoredaMappingMutation,
  useUpdateWoredaMutation,
} from '@/api/hadaf-api'
import { errorMessage } from '@/api/client'
import { Pagination } from '@/components/ui/pagination'
import { useWorkspace } from '@/components/workspace-provider'
import { makeLab } from '@/i18n'
import type { Locale } from '@/i18n'

const FIXED_WOREDAS = Array.from({ length: 14 }, (_, i) => {
  const num = String(i + 1).padStart(2, '0')
  return { code: `W${num}`, name: `Woreda ${num}`, name_am: `ወረዳ ${num}` }
})

const PAGE_SIZE = 8

export function WoredasPage({ locale }: { locale: Locale }) {
  const lab = makeLab(locale)
  const { bootstrap, can } = useWorkspace()
  const offices = bootstrap?.offices ?? []
  const clusters = bootstrap?.clusters ?? []
  const allWoredas = bootstrap?.woredas ?? []

  const canCreate = can('WOREDA', 'CREATE') || can('ORG_STRUCTURE', 'CREATE')
  const canUpdate = can('WOREDA', 'UPDATE') || can('ORG_STRUCTURE', 'UPDATE')
  const canManageMapping = canUpdate || canCreate

  const [search, setSearch] = useState('')
  const [clusterFilter, setClusterFilter] = useState<string>('all')
  const [offset, setOffset] = useState(0)
  const [draftCodesByOffice, setDraftCodesByOffice] = useState<Record<number, string[]>>({})
  const [savingOfficeId, setSavingOfficeId] = useState<number | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingSampleId, setEditingSampleId] = useState<number | null>(null)
  const [formName, setFormName] = useState('')
  const [formNameAm, setFormNameAm] = useState('')
  const [formCode, setFormCode] = useState('')

  const [createWoreda, createState] = useCreateWoredaMutation()
  const [updateWoreda, updateState] = useUpdateWoredaMutation()
  const [syncMapping] = useSyncWoredaMappingMutation()

  const clusterMap = useMemo(() => new Map(clusters.map((c) => [c.id, c])), [clusters])

  // Master Woreda list combining fixed Woreda 01-14 + any custom/edited Woredas from DB
  const masterWoredas = useMemo(() => {
    const byKey = new Map<
      string,
      { code: string; name: string; name_am: string; sampleId: number | null; mappedCount: number }
    >()
    if (allWoredas.length === 0) {
      for (const fw of FIXED_WOREDAS) {
        byKey.set(fw.code, { ...fw, sampleId: null, mappedCount: 0 })
      }
    } else {
      for (const w of allWoredas) {
        const key = (w.code || '').trim().toUpperCase() || w.name.trim().toLowerCase()
        const existing = byKey.get(key)
        if (!existing) {
          byKey.set(key, {
            code: (w.code || '').trim().toUpperCase() || w.name,
            name: w.name,
            name_am: w.name_am || '',
            sampleId: w.id,
            mappedCount: 1,
          })
        } else {
          existing.mappedCount += 1
        }
      }
    }
    return Array.from(byKey.values()).sort((a, b) => a.name.localeCompare(b.name))
  }, [allWoredas])

  const mappedCodesForOffice = useMemo(() => {
    const map = new Map<number, string[]>()
    for (const o of offices) {
      const codes = allWoredas
        .filter((w) => w.office_id === o.id)
        .map((w) => (w.code || '').trim().toUpperCase() || w.name.trim().toLowerCase())
      map.set(o.id, codes)
    }
    return map
  }, [offices, allWoredas])

  const visibleOffices = useMemo(() => {
    const q = search.trim().toLowerCase()
    return offices.filter((o) => {
      if (clusterFilter !== 'all' && o.cluster_id !== Number(clusterFilter)) return false
      if (!q) return true
      const cl = clusterMap.get(o.cluster_id)
      return (
        o.name.toLowerCase().includes(q) ||
        (o.name_am || '').toLowerCase().includes(q) ||
        (cl?.name || '').toLowerCase().includes(q)
      )
    })
  }, [offices, clusterFilter, search, clusterMap])

  const pagedOffices = useMemo(
    () => visibleOffices.slice(offset, offset + PAGE_SIZE),
    [visibleOffices, offset],
  )

  function getSelectedCodes(officeId: number): string[] {
    if (draftCodesByOffice[officeId] !== undefined) return draftCodesByOffice[officeId]
    return mappedCodesForOffice.get(officeId) ?? []
  }

  function isDirty(officeId: number): boolean {
    const draft = draftCodesByOffice[officeId]
    if (!draft) return false
    const saved = new Set(mappedCodesForOffice.get(officeId) ?? [])
    if (draft.length !== saved.size) return true
    return draft.some((c) => !saved.has(c))
  }

  function setOfficeCodes(officeId: number, codes: string[]) {
    setDraftCodesByOffice((prev) => ({ ...prev, [officeId]: codes }))
  }

  async function handleSaveOfficeMapping(officeId: number) {
    const codes = getSelectedCodes(officeId)
    setSavingOfficeId(officeId)
    try {
      await syncMapping({ office_id: officeId, codes }).unwrap()
      setDraftCodesByOffice((prev) => {
        const next = { ...prev }
        delete next[officeId]
        return next
      })
      toast.success(lab('Woreda mapping updated.', 'የወረዳ ምደባ ተዘምኗል።'))
    } catch (cause) {
      toast.error(errorMessage(cause))
    } finally {
      setSavingOfficeId(null)
    }
  }

  function openCreate() {
    setEditingSampleId(null)
    setFormName('')
    setFormNameAm('')
    setFormCode('')
    setModalOpen(true)
  }

  function openEdit(item: { code: string; name: string; name_am: string; sampleId: number | null }) {
    if (!item.sampleId) return
    setEditingSampleId(item.sampleId)
    setFormName(item.name)
    setFormNameAm(item.name_am || '')
    setFormCode(item.code || '')
    setModalOpen(true)
  }

  async function handleSubmitMaster(event: React.FormEvent) {
    event.preventDefault()
    if (!formName.trim()) {
      toast.error(lab('Woreda name is required.', 'የወረዳ ስም ያስፈልጋል።'))
      return
    }
    try {
      if (editingSampleId) {
        await updateWoreda({
          id: editingSampleId,
          name: formName.trim(),
          name_am: formNameAm.trim(),
          code: formCode.trim().toUpperCase(),
          propagate_all: true,
        }).unwrap()
        toast.success(lab('Woreda updated across all offices.', 'ወረዳው በሁሉም ጽ/ቤቶች ተሻሽሏል።'))
      } else {
        await createWoreda({
          name: formName.trim(),
          name_am: formNameAm.trim(),
          code: formCode.trim().toUpperCase(),
          propagate_all: true,
        }).unwrap()
        toast.success(lab('Woreda created and mapped to all offices.', 'ወረዳው ተፈጥሮ ለሁሉም ጽ/ቤቶች ተመድቧል።'))
      }
      setModalOpen(false)
    } catch (cause) {
      toast.error(errorMessage(cause))
    }
  }

  return (
    <section className="hx-page">
      <div className="hx-page-head">
        <div>
          <span className="hx-eyebrow">{lab('Woreda management', 'የወረዳ አስተዳደር')}</span>
          <h1>{lab('Woredas & Office Mapping', 'ወረዳዎች እና የጽ/ቤት ምደባ')}</h1>
          <p className="hx-muted">
            {lab(
              'Add or edit Woredas once to automatically sync across all Offices, and customize per-Office Woreda mapping below.',
              'አንድ ወረዳ ሲጨምሩ ወይም ሲያስተካክሉ በራስ-ሰር ለሁሉም ጽ/ቤቶች ይመደባል፤ ከታችም ለእያንዳንዱ ጽ/ቤት ምደባውን ማስተካከል ይችላሉ።',
            )}
          </p>
        </div>
        {canCreate && (
          <div className="hx-head-actions">
            <button type="button" className="hx-btn hx-btn-primary" onClick={openCreate}>
              <Plus size={16} /> {lab('Add Woreda (All Offices)', 'ወረዳ ጨምር (ለሁሉም ጽ/ቤቶች)')}
            </button>
          </div>
        )}
      </div>

      {/* Master Woredas Bar */}
      <article className="hx-panel" style={{ marginBottom: 14 }}>
        <header className="hx-panel-head">
          <div>
            <h2>{lab('Master Woredas', 'ዋና የወረዳዎች ዝርዝር')}</h2>
            <p className="hx-muted">
              {lab(
                'Editing any Woreda here updates its name and code across every mapped Office.',
                'እዚህ የሚደረግ ማንኛውም የወረዳ ማሻሻያ በሁሉም የተመደቡ ጽ/ቤቶች ላይ በራስ-ሰር ይዘምናል።',
              )}
            </p>
          </div>
          <span className="hx-pill">{masterWoredas.length} {lab('Woredas', 'ወረዳዎች')}</span>
        </header>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {masterWoredas.map((mw) => (
            <div
              key={`${mw.code}-${mw.name}`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '5px 10px',
                borderRadius: 999,
                border: '1px solid var(--hx-line)',
                background: '#f8fafc',
                fontSize: 12,
              }}
            >
              <MapPin size={12} className="hx-muted" />
              <strong>{locale === 'am' && mw.name_am ? mw.name_am : mw.name}</strong>
              {mw.code && <span className="hx-muted">({mw.code})</span>}
              {canUpdate && mw.sampleId && (
                <button
                  type="button"
                  className="hx-icon-btn"
                  style={{ padding: 2 }}
                  onClick={() => openEdit(mw)}
                  title={lab('Edit across all offices', 'በሁሉም ጽ/ቤቶች አስተካክል')}
                >
                  <Pencil size={12} />
                </button>
              )}
            </div>
          ))}
        </div>
      </article>

      {/* Per-Office Mapping with Pagination */}
      <article className="hx-panel">
        <div className="hx-toolbar" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 14, alignItems: 'center' }}>
          <label className="hx-search" style={{ flex: '1 1 240px', maxWidth: 340 }}>
            <Search size={15} />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setOffset(0)
              }}
              placeholder={lab('Search Office or Cluster…', 'ጽ/ቤት ወይም ክላስተር ይፈልጉ…')}
            />
          </label>
          <select
            className="hx-select"
            value={clusterFilter}
            onChange={(e) => {
              setClusterFilter(e.target.value)
              setOffset(0)
            }}
            aria-label={lab('Filter by cluster', 'በክላስተር አጣራ')}
          >
            <option value="all">{lab('All clusters', 'ሁሉም ክላስተሮች')}</option>
            {clusters.map((c) => (
              <option key={c.id} value={c.id}>
                {locale === 'am' && c.name_am ? c.name_am : c.name}
              </option>
            ))}
          </select>
          {(search || clusterFilter !== 'all') && (
            <button
              type="button"
              className="hx-btn hx-btn-ghost"
              onClick={() => {
                setSearch('')
                setClusterFilter('all')
                setOffset(0)
              }}
            >
              <X size={14} /> {lab('Clear', 'አጽዳ')}
            </button>
          )}
        </div>

        <div style={{ display: 'grid', gap: 12 }}>
          {pagedOffices.length === 0 && (
            <p className="hx-muted">{lab('No offices match this filter.', 'ከዚህ ማጣሪያ ጋር የሚዛመድ ጽ/ቤት የለም።')}</p>
          )}

          {pagedOffices.map((office) => {
            const cl = clusterMap.get(office.cluster_id)
            const selected = getSelectedCodes(office.id)
            const dirty = isDirty(office.id)
            const halfIdx = Math.ceil(masterWoredas.length / 2)

            return (
              <div
                key={office.id}
                style={{
                  padding: 14,
                  borderRadius: 10,
                  border: dirty ? '1.5px solid #0f766e' : '1px solid var(--hx-line)',
                  background: dirty ? 'rgba(15, 118, 110, 0.04)' : '#fff',
                  display: 'grid',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Building2 size={16} className="hx-muted" />
                    <strong>{locale === 'am' && office.name_am ? office.name_am : office.name}</strong>
                    {cl && (
                      <span className="hx-pill">
                        {locale === 'am' && cl.name_am ? cl.name_am : cl.name}
                      </span>
                    )}
                    <span className="hx-pill is-on">
                      <MapPin size={11} /> {selected.length} / {masterWoredas.length} {lab('mapped', 'ተመድቧል')}
                    </span>
                  </div>

                  {canManageMapping && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                      <button
                        type="button"
                        className="hx-btn hx-btn-ghost hx-btn-tiny"
                        onClick={() => setOfficeCodes(office.id, masterWoredas.map((w) => w.code))}
                      >
                        {lab('All', 'ሁሉንም')}
                      </button>
                      <button
                        type="button"
                        className="hx-btn hx-btn-ghost hx-btn-tiny"
                        onClick={() => setOfficeCodes(office.id, masterWoredas.slice(0, halfIdx).map((w) => w.code))}
                      >
                        {lab('1st Half', '1ኛ ግማሽ')}
                      </button>
                      <button
                        type="button"
                        className="hx-btn hx-btn-ghost hx-btn-tiny"
                        onClick={() => setOfficeCodes(office.id, masterWoredas.slice(halfIdx).map((w) => w.code))}
                      >
                        {lab('2nd Half', '2ኛ ግማሽ')}
                      </button>
                      <button
                        type="button"
                        className="hx-btn hx-btn-ghost hx-btn-tiny"
                        onClick={() => setOfficeCodes(office.id, [])}
                      >
                        {lab('None', 'ምንም')}
                      </button>
                      {dirty && (
                        <button
                          type="button"
                          className="hx-btn hx-btn-primary hx-btn-tiny"
                          disabled={savingOfficeId === office.id}
                          onClick={() => void handleSaveOfficeMapping(office.id)}
                        >
                          {savingOfficeId === office.id ? <Check size={12} /> : <Save size={12} />}
                          {savingOfficeId === office.id ? lab('Saving…', 'በማስቀመጥ…') : lab('Save Mapping', 'ምደባን አስቀምጥ')}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {masterWoredas.map((w) => {
                    const checked = selected.includes(w.code)
                    return (
                      <label
                        key={w.code}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          padding: '4px 10px',
                          borderRadius: 999,
                          border: checked ? '1px solid #0f766e' : '1px solid var(--hx-line)',
                          background: checked ? 'rgba(15, 118, 110, 0.1)' : '#f8fafc',
                          color: checked ? '#0f766e' : '#475569',
                          fontSize: 12,
                          fontWeight: checked ? 600 : 400,
                          cursor: canManageMapping ? 'pointer' : 'default',
                        }}
                      >
                        <input
                          type="checkbox"
                          disabled={!canManageMapping}
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...selected, w.code]
                              : selected.filter((c) => c !== w.code)
                            setOfficeCodes(office.id, next)
                          }}
                        />
                        <span>{locale === 'am' && w.name_am ? w.name_am : w.name}</span>
                      </label>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>

        <Pagination
          count={visibleOffices.length}
          limit={PAGE_SIZE}
          offset={offset}
          onOffsetChange={setOffset}
          locale={locale}
        />
      </article>

      {modalOpen && (
        <div className="hx-modal-overlay" role="dialog" aria-modal="true" onClick={() => setModalOpen(false)}>
          <form className="hx-modal" style={{ maxWidth: 460 }} onSubmit={handleSubmitMaster} onClick={(e) => e.stopPropagation()}>
            <div className="hx-modal-head">
              <div>
                <h3>
                  {editingSampleId
                    ? lab('Edit Woreda (All Offices)', 'ወረዳ አስተካክል (በሁሉም ጽ/ቤቶች)')
                    : lab('Add Woreda (Auto-Map to All Offices)', 'ወረዳ ጨምር (ለሁሉም ጽ/ቤቶች)')}
                </h3>
              </div>
              <button type="button" className="hx-modal-close" onClick={() => setModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="hx-modal-body">
              <label style={{ display: 'grid', gap: 4 }}>
                <span>{lab('Woreda Name (English)', 'የወረዳ ስም (እንግሊዝኛ)')} *</span>
                <input
                  className="hx-input"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Woreda 15"
                  required
                />
              </label>
              <label style={{ display: 'grid', gap: 4 }}>
                <span>{lab('Woreda Name (Amharic)', 'የወረዳ ስም (አማርኛ)')}</span>
                <input
                  className="hx-input"
                  value={formNameAm}
                  onChange={(e) => setFormNameAm(e.target.value)}
                  placeholder="ለምሳሌ ወረዳ 15"
                />
              </label>
              <label style={{ display: 'grid', gap: 4 }}>
                <span>{lab('Code', 'ኮድ')}</span>
                <input
                  className="hx-input"
                  value={formCode}
                  onChange={(e) => setFormCode(e.target.value)}
                  placeholder="e.g. W15"
                />
              </label>
            </div>
            <div className="hx-modal-foot">
              <button type="button" className="hx-btn hx-btn-ghost" onClick={() => setModalOpen(false)}>
                {lab('Cancel', 'ሰርዝ')}
              </button>
              <button
                type="submit"
                className="hx-btn hx-btn-primary"
                disabled={createState.isLoading || updateState.isLoading}
              >
                {editingSampleId ? lab('Save Changes', 'ለውጦችን አስቀምጥ') : lab('Add & Map to All', 'ጨምር እና መድብ')}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  )
}
