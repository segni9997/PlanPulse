'use client'

/**
 * Language registry and row-copy editor.
 *
 * Two kinds of copy live in one place here: the tenant's own data — cluster,
 * office, outcome, action, role, metric and month names — and the interface
 * itself, whose keys are the English strings the screens pass to `lab()`. Both
 * are `Translation` rows, so both are edited with the same picker and a new
 * language is one column of copy rather than a code change.
 *
 * The editor is split in two: the left side lists every row of the chosen table
 * with its state, so a missing translation is visible instead of hidden behind
 * a select; the right side edits the chosen row in the chosen language.
 */

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Check, CircleAlert, CircleCheck, Globe2, Languages, Loader2, Plus, Search, Sparkles, Trash2, X } from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { useWorkspace } from '@/components/workspace-provider'
import {
  useApplyTranslationsMutation,
  useBatchLocalizeMutation,
  useCreateLanguageMutation,
  useListLanguagesQuery,
  useListUiStringsQuery,
  useSaveTranslationMutation,
  useUpdateLanguageMutation,
} from '@/api/hadaf-api'
import { makeLab } from '@/i18n'
import type { Locale, TranslationFields } from '@/i18n'
import type { TranslationEntity } from '@/lib/types'
import { AiTranslateButton, BatchApprovalModal, type BatchItemCandidate } from '@/components/ai'

const ENTITIES: { key: TranslationEntity; field: string; en: string; am: string }[] = [
  { key: 'subcity', field: 'name', en: 'Sub-cities', am: 'ክፍለ ከተማዎች' },
  { key: 'cluster', field: 'name', en: 'Clusters', am: 'ክላስተሮች' },
  { key: 'office', field: 'name', en: 'Offices', am: 'ጽ/ቤቶች' },
  { key: 'goal', field: 'title', en: 'Outcomes', am: 'ግቦች' },
  { key: 'action', field: 'title', en: 'Actions', am: 'ተግባራት' },
  { key: 'role', field: 'name', en: 'Roles', am: 'ሚናዎች' },
  { key: 'unit', field: 'label', en: 'Metrics', am: 'መለኪያዎች' },
  { key: 'month', field: 'name', en: 'Months', am: 'ወራት' },
  { key: 'ui', field: 'text', en: 'Interface', am: 'በይነገጽ ፅሁፍ' },
]

const FIELD_OF = Object.fromEntries(ENTITIES.map((item) => [item.key, item.field])) as Record<
  TranslationEntity,
  string
>

interface RowOption {
  id: number
  label: string
  translations: TranslationFields
}

export function LanguageSettings({ locale }: { locale: Locale }) {
  const { bootstrap, roles, goals, visibleRows, can, notify } = useWorkspace()
  const lab = makeLab(locale)
  const canManage = can('ROLE_PERMISSION', 'CREATE', 'UPDATE')

  const { data, isLoading } = useListLanguagesQuery({ all: true })
  const { data: uiStrings } = useListUiStringsQuery()
  const [createLanguage, createState] = useCreateLanguageMutation()
  const [updateLanguage] = useUpdateLanguageMutation()
  const [saveTranslation, saveState] = useSaveTranslationMutation()
  const [batchLocalize, { isLoading: isBatchLocalizing }] = useBatchLocalizeMutation()
  const [applyTranslations, { isLoading: isBatchApplying }] = useApplyTranslationsMutation()

  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false)
  const [batchCandidates, setBatchCandidates] = useState<BatchItemCandidate[]>([])

  const languages = data?.results ?? []
  const defaultCode = data?.default ?? 'en'
  const editors = useMemo(() => languages.filter((language) => language.code !== defaultCode), [languages, defaultCode])

  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [native, setNative] = useState('')

  const [language, setLanguage] = useState(editors[0]?.code ?? '')
  const [entity, setEntity] = useState<TranslationEntity>('cluster')
  const [objectId, setObjectId] = useState('')
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')
  const [onlyMissing, setOnlyMissing] = useState(false)

  useEffect(() => {
    if (!editors.some((item) => item.code === language)) setLanguage(editors[0]?.code ?? '')
  }, [editors, language])

  const buckets = useMemo<Record<TranslationEntity, RowOption[]>>(
    () => ({
      subcity: (bootstrap?.subcities ?? []).map((item) => ({
        id: item.id,
        label: item.name,
        translations: item.translations,
      })),
      cluster: (bootstrap?.clusters ?? []).map((item) => ({
        id: item.id,
        label: item.name,
        translations: item.translations,
      })),
      office: (bootstrap?.offices ?? []).map((item) => ({
        id: item.id,
        label: item.name,
        translations: item.translations,
      })),
      goal: goals.map((item) => ({
        id: item.id,
        label: item.title || item.goal,
        translations: item.translations,
      })),
      action: visibleRows.map((item) => ({
        id: item.id,
        label: item.action,
        translations: item.translations?.action ?? {},
      })),
      role: roles.map((item) => ({ id: item.id, label: item.name, translations: item.translations })),
      unit: (bootstrap?.units ?? []).map((item) => ({
        id: item.id,
        label: item.label,
        translations: item.translations,
      })),
      month: (bootstrap?.months ?? []).map((item) => ({
        id: item.id,
        label: item.name,
        translations: item.translations,
      })),
      // Interface labels: the English source string is the row key.
      ui: (uiStrings?.results ?? []).map((item) => ({
        id: item.id,
        label: item.key,
        translations: item.translations,
      })),
    }),
    [bootstrap, goals, roles, uiStrings, visibleRows],
  )

  const field = FIELD_OF[entity]
  const stored = (row: RowOption) => row.translations?.[language]?.[field]?.trim() ?? ''

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return [...buckets[entity]]
      .sort((left, right) => left.label.localeCompare(right.label))
      .filter((row) => {
        if (onlyMissing && stored(row)) return false
        if (!needle) return true
        return row.label.toLowerCase().includes(needle) || stored(row).toLowerCase().includes(needle)
      })
    // `stored` reads the language and field, which are listed too.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buckets, entity, query, onlyMissing, language, field])

  const done = buckets[entity].filter((row) => stored(row)).length
  const total = buckets[entity].length
  const selected = buckets[entity].find((item) => String(item.id) === objectId)
  const current = selected ? stored(selected) : ''
  const languageName = languages.find((item) => item.code === language)?.native ?? language

  // Keep the editor showing whatever is stored for the chosen row and language.
  useEffect(() => {
    setText(current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [objectId, entity, language])

  async function addLanguage(event: FormEvent) {
    event.preventDefault()
    try {
      await createLanguage({ code: code.trim().toLowerCase(), name: name.trim(), native: native.trim() || undefined }).unwrap()
      notify(lab(`Language ${code} added.`, `ቋንቋ ${code} ተጨምሯል።`))
      setCode('')
      setName('')
      setNative('')
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : lab('The language could not be added.', 'ቋንቋውን መጨመር አልተቻለም።'))
    }
  }

  async function commit(value = text) {
    if (!language || !selected) return
    try {
      await saveTranslation({ entity, object_id: selected.id, field, language, text: value }).unwrap()
      setText(value)
      notify(lab('Translation saved.', 'ትርጉሙ ተቀምጧል።'))
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : lab('The translation could not be saved.', 'ትርጉሙን ማስቀመጥ አልተቻለም።'))
    }
  }

  async function handleStartBatchLocalization() {
    const missing = buckets[entity].filter((row) => !stored(row)).slice(0, 25)
    if (missing.length === 0) {
      notify(
        lab(
          `All ${entity} items are already translated for ${languageName}!`,
          `ለ${languageName} ሁሉም የ${entity} ረድፎች አስቀድመው ተተርጉመዋል!`,
        ),
      )
      return
    }

    try {
      const itemsPayload = missing.map((r) => ({
        id: r.id,
        text: r.label,
        entity,
        field,
      }))
      const res = await batchLocalize({
        items: itemsPayload,
        target_language: language,
        context: `Ethiopian regional government planning: ${entity} names`,
      }).unwrap()

      const candidates: BatchItemCandidate[] = (res.items || []).map((item) => {
        const original = missing.find((m) => m.id === item.id)
        return {
          id: Number(item.id),
          sourceText: original?.label || item.source_text || item.text,
          translation: item.translation || item.text || '',
          entity,
          field,
        }
      })

      setBatchCandidates(candidates)
      setIsBatchModalOpen(true)
    } catch (err: any) {
      const detail =
        err?.data?.detail ||
        err?.data?.error ||
        err?.message ||
        lab('Batch AI localization failed.', 'የቡድን AI ትርጉም አልተሳካም።')
      notify(detail)
    }
  }

  async function handleBatchApprove(
    approved: Array<{ id: number; translation: string; entity: string; field: string }>,
  ) {
    try {
      const payload = approved.map((item) => ({
        entity: item.entity,
        object_id: item.id,
        field: item.field,
        language,
        text: item.translation,
      }))

      await applyTranslations({ translations: payload }).unwrap()
      setIsBatchModalOpen(false)
      notify(
        lab(
          `Applied ${approved.length} translations successfully!`,
          `${approved.length} ትርጉሞች በተሳካ ሁኔታ ተተግብረዋል!`,
        ),
      )
    } catch (err: any) {
      const detail =
        err?.data?.detail ||
        err?.message ||
        lab('Failed to apply batch translations.', 'የቡድን ትርጉሞችን መተግበር አልተቻለም።')
      notify(detail)
    }
  }

  return (
    <div className="hx-access-panel">
      <div className="hx-panel-head">
        <div>
          <h2>{lab('Languages', 'ቋንቋዎች')}</h2>
          <p>
            {lab(
              'Register a language, then translate the names this office uses. English stays the fallback for anything not translated.',
              'ቋንቋ ይመዝግቡ፣ ከዚያ ይህ ጽ/ቤት የሚጠቀምባቸውን ስሞች ይተርጉሙ። ያልተተረጎመው ነገር በእንግሊዝኛ ይቀራል።',
            )}
          </p>
        </div>
        <span className="hx-pill">
          <Globe2 size={13} /> {languages.length}
        </span>
      </div>

      {isLoading ? (
        <p className="hx-muted" style={{ padding: '14px 20px' }}>
          {lab('Loading languages…', 'ቋንቋዎች በመጫን ላይ…')}
        </p>
      ) : (
        <ul className="hx-lang-list">
          {languages.map((item) => (
            <li key={item.code} className={item.is_active ? 'hx-lang-row' : 'hx-lang-row is-hidden'}>
              <i className="hx-dot color-teal" />
              <div className="hx-lang-name">
                <strong>{item.native}</strong>
                <small>
                  {item.name} · <code>{item.code}</code>
                </small>
              </div>
              {item.is_default ? <span className="hx-pill is-approved">{lab('Default', 'ነባሪ')}</span> : <span />}
              {item.is_active ? null : <span className="hx-pill">{lab('Hidden', 'ተደብቋል')}</span>}
              <div className="hx-lang-tools">
                <Switch
                  checked={item.is_active}
                  disabled={!canManage || item.is_default}
                  aria-label={`${item.native} ${lab('active', 'ንቁ')}`}
                  onCheckedChange={(checked) => void updateLanguage({ code: item.code, is_active: checked })}
                />
                {item.is_default || !canManage ? null : (
                  <button
                    type="button"
                    className="hx-btn hx-btn-ghost hx-btn-tiny"
                    onClick={() => void updateLanguage({ code: item.code, is_default: true })}
                  >
                    <Check size={12} /> {lab('Make default', 'ነባሪ አድርግ')}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {canManage ? (
        <form className="hx-lang-add" onSubmit={addLanguage}>
          <div className="hx-form-field">
            <label>{lab('Code', 'ኮድ')}</label>
            <input
              required
              maxLength={8}
              placeholder="ti"
              value={code}
              onChange={(event) => setCode(event.target.value.toLowerCase())}
            />
          </div>
          <div className="hx-form-field">
            <label>{lab('Name (English)', 'ስም (እንግሊዝኛ)')}</label>
            <input
              required
              maxLength={64}
              placeholder="Tigrinya"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="hx-form-field">
            <label>{lab('Native name', 'የአፍ መፍቻ ስም')}</label>
            <input maxLength={64} placeholder="ትግርኛ" value={native} onChange={(event) => setNative(event.target.value)} />
          </div>
          <button type="submit" className="hx-btn hx-btn-primary" disabled={createState.isLoading}>
            <Plus size={13} /> {lab('Add language', 'ቋንቋ ጨምር')}
          </button>
        </form>
      ) : null}

      <div className="hx-panel-head is-section" style={{ marginTop: 8 }}>
        <div>
          <h3>
            <Languages size={14} /> {lab('Translate names', 'ስሞችን ተርጉም')}
          </h3>
          <p>
            {lab(
              'Pick a language and a table, then choose a row to translate. The tick shows what is already done.',
              'ቋንቋና ሠንጠረዥ ይምረጡ፣ ከዚያ ለመተርጎም ረድፍ ይምረጡ። የተሠራውን ምልክቱ ያሳያል።',
            )}
          </p>
        </div>
      </div>

      <div className="hx-i18n">
        {editors.length === 0 ? (
          <div className="hx-i18n-empty">
            <Globe2 size={20} />
            <span>{lab('Add a language above to start translating.', 'ለመተርጎም መጀመሪያ ከላይ ቋንቋ ይጨምሩ።')}</span>
          </div>
        ) : (
          <>
            <div className="hx-i18n-pills" role="group" aria-label={lab('Language', 'ቋንቋ')}>
              {editors.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  className={item.code === language ? 'hx-i18n-pill is-active' : 'hx-i18n-pill'}
                  onClick={() => setLanguage(item.code)}
                >
                  {item.native}
                  <small>{item.code}</small>
                </button>
              ))}
            </div>

            <div className="hx-i18n-pills" role="group" aria-label={lab('Table', 'ሠንጠረዥ')}>
              {ENTITIES.map((item) => {
                const count = buckets[item.key].filter((row) =>
                  row.translations?.[language]?.[item.field]?.trim(),
                ).length
                const size = buckets[item.key].length
                return (
                  <button
                    key={item.key}
                    type="button"
                    className={item.key === entity ? 'hx-i18n-pill is-active' : 'hx-i18n-pill'}
                    onClick={() => {
                      setEntity(item.key)
                      setObjectId('')
                    }}
                  >
                    {lab(item.en, item.am)}
                    <small className={count === size ? 'is-done' : undefined}>
                      {count}/{size}
                    </small>
                  </button>
                )
              })}
            </div>

            <div className="hx-i18n-grid">
              <div className="hx-i18n-rows">
                <div className="hx-i18n-search">
                  <Search size={14} />
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={lab('Search rows…', 'ረድፎችን ፈልግ…')}
                    aria-label={lab('Search rows', 'ረድፎችን ፈልግ')}
                  />
                  <button
                    type="button"
                    className={onlyMissing ? 'hx-i18n-filter is-active' : 'hx-i18n-filter'}
                    onClick={() => setOnlyMissing((value) => !value)}
                    aria-pressed={onlyMissing}
                  >
                    {lab('Missing', 'የጎደሉ')}
                  </button>
                  {canManage && (
                    <button
                      type="button"
                      className="hx-btn hx-btn-ghost hx-btn-tiny"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        color: '#059669',
                        borderColor: 'rgba(16, 185, 129, 0.3)',
                        background: 'rgba(16, 185, 129, 0.06)',
                        whiteSpace: 'nowrap',
                      }}
                      disabled={isBatchLocalizing || isBatchApplying}
                      onClick={handleStartBatchLocalization}
                      title={lab(
                        `Translate missing ${entity} items into ${languageName} using Groq AI`,
                        `የጎደሉትን የ${entity} ረድፎች ወደ ${languageName} በ Groq AI ተርጉም`,
                      )}
                    >
                      {isBatchLocalizing ? (
                        <Loader2 size={12} className="hx-spin" />
                      ) : (
                        <Sparkles size={12} />
                      )}
                      <span>{lab('AI Batch', 'በ AI ተርጉም')}</span>
                    </button>
                  )}
                </div>

                <div className="hx-i18n-list">
                  {rows.length === 0 ? (
                    <p className="hx-i18n-list-empty">
                      {lab('No row matches this filter.', 'ከዚህ ማጣሪያ ጋር የሚስማማ ረድፍ የለም።')}
                    </p>
                  ) : (
                    rows.map((row) => {
                      const value = stored(row)
                      const active = String(row.id) === objectId
                      return (
                        <button
                          key={row.id}
                          type="button"
                          className={active ? 'hx-i18n-item is-active' : 'hx-i18n-item'}
                          onClick={() => setObjectId(String(row.id))}
                        >
                          <span className="hx-i18n-item-label">
                            {row.label}
                            <small>
                              {value
                                ? value
                                : lab('Not translated yet', 'ገና አልተተረጎመም')}
                            </small>
                          </span>
                          {value ? (
                            <CircleCheck size={14} className="hx-i18n-state is-done" />
                          ) : (
                            <CircleAlert size={14} className="hx-i18n-state is-missing" />
                          )}
                        </button>
                      )
                    })
                  )}
                </div>

                <div className="hx-i18n-progress">
                  <span>
                    {done}/{total} {lab('translated', 'ተተርጉሟል')}
                  </span>
                  <div className="hx-i18n-bar">
                    <i style={{ width: total ? `${Math.round((done / total) * 100)}%` : '0%' }} />
                  </div>
                </div>
              </div>

              <div className={selected ? 'hx-i18n-editor' : 'hx-i18n-editor is-empty'}>
                {selected ? (
                  <>
                    <div className="hx-i18n-source">
                      <div>
                        <span>{lab('Source name', 'የመጀመሪያው ስም')}</span>
                        <strong>{selected.label}</strong>
                      </div>
                      <small>{lab('English', 'እንግሊዝኛ')}</small>
                    </div>

                    <label className="hx-i18n-field">
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          marginBottom: '4px',
                        }}
                      >
                        <span>
                          {lab('Translation', 'ትርጉም')} · {languageName}
                        </span>
                        <AiTranslateButton
                          text={selected.label}
                          entity={entity}
                          objectId={selected.id}
                          field={field}
                          locale={locale}
                          showLabel
                          size="tiny"
                          onApproved={(translations) => {
                            if (translations[language]) {
                              setText(translations[language])
                              void commit(translations[language])
                            }
                          }}
                        />
                      </div>
                      <input
                        value={text}
                        maxLength={255}
                        autoFocus
                        placeholder={selected.label}
                        disabled={!canManage || saveState.isLoading}
                        onChange={(event) => setText(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            event.preventDefault()
                            if (text.trim() && text !== current) void commit()
                          }
                        }}
                      />
                    </label>

                    <div className="hx-i18n-actions">
                      <button
                        type="button"
                        className="hx-btn hx-btn-primary"
                        disabled={!canManage || saveState.isLoading || !text.trim() || text === current}
                        onClick={() => void commit()}
                      >
                        <Check size={13} /> {lab('Save translation', 'ትርጉም አስቀምጥ')}
                      </button>
                      <button
                        type="button"
                        className="hx-btn hx-btn-ghost"
                        disabled={!canManage || saveState.isLoading || !current}
                        onClick={() => void commit('')}
                      >
                        <Trash2 size={13} /> {lab('Remove', 'አስወግድ')}
                      </button>
                      <span className={current ? 'hx-i18n-status is-done' : 'hx-i18n-status is-missing'}>
                        {current
                          ? lab('Saved for this language', 'ለዚህ ቋንቋ ተቀምጧል')
                          : lab('Falls back to English', 'ወደ እንግሊዝኛ ይመለሳል')}
                      </span>
                    </div>

                    <p className="hx-i18n-hint">
                      {lab(
                        'Press Enter to save. Clearing the box removes the translation and the row falls back to English.',
                        'ለማስቀመጥ Enter ይጫኑ። ሳጥኑን ባዶ ማድረግ ትርጉሙን ያስወግዳል፤ ረድፉም ወደ እንግሊዝኛ ይመለሳል።',
                      )}
                    </p>
                  </>
                ) : (
                  <>
                    <div className="hx-i18n-empty">
                      <Languages size={20} />
                      <span>{lab('Choose a row on the left to edit it.', 'ለማርትዕ በግራ በኩል ረድፍ ይምረጡ።')}</span>
                    </div>
                    {query.trim() ? (
                      <button type="button" className="hx-btn hx-btn-ghost hx-btn-tiny" onClick={() => setQuery('')}>
                        <X size={12} /> {lab('Clear search', 'ፍለጋውን አጽዳ')}
                      </button>
                    ) : null}
                  </>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      <BatchApprovalModal
        isOpen={isBatchModalOpen}
        locale={locale}
        entity={entity}
        targetLanguageName={languageName}
        targetLanguageCode={language}
        items={batchCandidates}
        isSaving={isBatchApplying}
        onApprove={handleBatchApprove}
        onClose={() => setIsBatchModalOpen(false)}
      />
    </div>
  )
}
