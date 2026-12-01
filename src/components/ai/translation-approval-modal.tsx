import React, { useState, useEffect } from 'react'
import { Check, Sparkles, X, Languages, Globe } from 'lucide-react'
import { makeLab } from '@/i18n'
import type { Locale } from '@/i18n'
import { useListLanguagesQuery } from '@/api/hadaf-api'

export interface TranslationApprovalModalProps {
  isOpen: boolean
  locale: Locale
  sourceText: string
  detectedSourceLanguage: string
  initialTranslations: Record<string, string>
  entity?: string
  field?: string
  isSaving?: boolean
  onApprove: (translations: Record<string, string>) => Promise<void> | void
  onClose: () => void
}

export function TranslationApprovalModal({
  isOpen,
  locale,
  sourceText,
  detectedSourceLanguage,
  initialTranslations,
  entity,
  isSaving = false,
  onApprove,
  onClose,
}: TranslationApprovalModalProps) {
  const lab = makeLab(locale)
  const { data: langData } = useListLanguagesQuery()
  const activeLanguages = langData?.results ?? []

  // Editable translations map (langCode -> translated text)
  const [translations, setTranslations] = useState<Record<string, string>>({})

  useEffect(() => {
    if (isOpen) {
      setTranslations({ ...initialTranslations })
    }
  }, [isOpen, initialTranslations])

  if (!isOpen) return null

  const handleTextChange = (langCode: string, value: string) => {
    setTranslations((prev) => ({
      ...prev,
      [langCode]: value,
    }))
  }

  const getLanguageMeta = (code: string) => {
    const found = activeLanguages.find((l) => l.code === code)
    if (found) {
      return {
        name: found.name,
        native: found.native || found.name,
        code: found.code,
      }
    }
    const names: Record<string, { name: string; native: string }> = {
      en: { name: 'English', native: 'English' },
      am: { name: 'Amharic', native: 'አማርኛ' },
      om: { name: 'Afaan Oromoo', native: 'Afaan Oromoo' },
      ti: { name: 'Tigrinya', native: 'ትግርኛ' },
      so: { name: 'Somali', native: 'Soomaali' },
      aa: { name: 'Afar', native: 'Qafaraf' },
    }
    return names[code] ? { ...names[code], code } : { name: code.toUpperCase(), native: code.toUpperCase(), code }
  }

  const detectedMeta = getLanguageMeta(detectedSourceLanguage)

  // Target languages to show: all active languages plus any returned by Gemini
  const allCodes = Array.from(
    new Set([
      ...activeLanguages.filter((l) => l.is_active).map((l) => l.code),
      ...Object.keys(translations),
    ]),
  ).filter((c) => c !== detectedSourceLanguage)

  const handleApprove = async () => {
    await onApprove(translations)
  }

  return (
    <div className="hx-modal-overlay" onClick={() => !isSaving && onClose()}>
      <div
        className="hx-modal is-large"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '640px' }}
      >
        {/* Modal Header */}
        <div className="hx-modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: '8px',
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                display: 'grid',
                placeItems: 'center',
                color: '#fff',
                boxShadow: '0 2px 8px rgba(16, 185, 129, 0.25)',
              }}
            >
              <Sparkles size={16} />
            </div>
            <div>
              <h3>{lab('AI Localization Review', 'የ AI ትርጉም ግምገማ')}</h3>
              <p>
                {lab(
                  'Powered by Groq AI · Verify and adjust before applying',
                  'በ Groq AI የቀረበ · ከመተግበሩ በፊት ያረጋግጡና ያስተካክሉ',
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="hx-modal-close"
            onClick={() => !isSaving && onClose()}
            aria-label={lab('Close', 'ዝጋ')}
            disabled={isSaving}
          >
            <X size={16} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="hx-modal-body" style={{ gap: '16px' }}>
          {/* Source Text Card */}
          <div
            style={{
              padding: '12px 14px',
              borderRadius: '10px',
              border: '1px solid var(--hx-line)',
              background: 'var(--hx-surface-2)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '6px',
              }}
            >
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  color: 'var(--hx-ink-3)',
                }}
              >
                {lab('Original Source Text', 'የመጀመሪያ ጽሁፍ')}
              </span>
              <span
                className="hx-pill is-active"
                style={{
                  fontSize: '11px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: '#dcfce7',
                  color: '#166534',
                  borderColor: '#bbf7d0',
                }}
              >
                <Globe size={11} />
                {lab('Detected:', 'የተገኘው፦')} {detectedMeta.native} ({detectedMeta.code})
              </span>
            </div>
            <div
              style={{
                fontSize: '14px',
                fontWeight: 600,
                color: 'var(--hx-ink)',
                wordBreak: 'break-word',
              }}
            >
              {sourceText}
            </div>
            {entity && (
              <div style={{ fontSize: '11px', color: 'var(--hx-ink-3)', marginTop: '4px' }}>
                {lab('Entity type:', 'የአካሉ አይነት፦')} <code style={{ fontSize: '11px' }}>{entity}</code>
              </div>
            )}
          </div>

          {/* Target Translations List */}
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                marginBottom: '10px',
              }}
            >
              <Languages size={14} style={{ color: 'var(--hx-teal)' }} />
              <span
                style={{
                  fontSize: '12px',
                  fontWeight: 600,
                  color: 'var(--hx-ink)',
                }}
              >
                {lab('Target Languages (Editable)', 'ዒላማ ቋንቋዎች (ሊስተካከሉ የሚችሉ)')}
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {allCodes.length === 0 ? (
                <p className="hx-muted" style={{ fontSize: '13px', margin: '4px 0' }}>
                  {lab(
                    'No other active languages found. Add more languages in Settings > Languages.',
                    'ሌላ ንቁ ቋንቋ አልተገኘም። ተጨማሪ ቋንቋዎችን በቅንብሮች > ቋንቋዎች ውስጥ ይጨምሩ።',
                  )}
                </p>
              ) : (
                allCodes.map((code) => {
                  const meta = getLanguageMeta(code)
                  const val = translations[code] ?? ''
                  return (
                    <div
                      key={code}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1px solid var(--hx-line)',
                        background: 'var(--hx-surface)',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          marginBottom: '6px',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <strong style={{ fontSize: '13px', color: 'var(--hx-ink)' }}>
                            {meta.native}
                          </strong>
                          <span style={{ fontSize: '11px', color: 'var(--hx-ink-3)' }}>
                            ({meta.name} · <code>{code}</code>)
                          </span>
                        </div>
                        {val.trim() ? (
                          <span
                            style={{
                              fontSize: '11px',
                              color: '#15803d',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px',
                            }}
                          >
                            <Check size={11} /> {lab('Ready', 'ተዘጋጅቷል')}
                          </span>
                        ) : (
                          <span style={{ fontSize: '11px', color: '#b45309' }}>
                            {lab('Empty', 'ባዶ')}
                          </span>
                        )}
                      </div>
                      <input
                        type="text"
                        className="hx-input"
                        value={val}
                        onChange={(e) => handleTextChange(code, e.target.value)}
                        placeholder={lab(`Translation in ${meta.native}…`, `በ${meta.native} ትርጉም…`)}
                        style={{
                          width: '100%',
                          fontSize: '13px',
                          padding: '7px 10px',
                        }}
                      />
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="hx-modal-foot" style={{ justifyContent: 'space-between' }}>
          <button
            type="button"
            className="hx-btn hx-btn-ghost"
            onClick={onClose}
            disabled={isSaving}
          >
            {lab('Cancel', 'ሰርዝ')}
          </button>
          <button
            type="button"
            className="hx-btn hx-btn-primary"
            onClick={handleApprove}
            disabled={isSaving || Object.values(translations).filter((t) => t.trim()).length === 0}
            style={{
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              borderColor: '#059669',
            }}
          >
            <Check size={13} />{' '}
            {isSaving
              ? lab('Applying Translations…', 'ትርጉሞችን በመተግበር ላይ…')
              : lab('Approve & Apply', 'አጽድቅና ተግብር')}
          </button>
        </div>
      </div>
    </div>
  )
}
