import React, { useState, useEffect } from 'react'
import { Check, Sparkles, X, AlertCircle } from 'lucide-react'
import { makeLab } from '@/i18n'
import type { Locale } from '@/i18n'

export interface BatchItemCandidate {
  id: number
  sourceText: string
  translation: string
  entity: string
  field: string
}

export interface BatchApprovalModalProps {
  isOpen: boolean
  locale: Locale
  entity: string
  targetLanguageName: string
  targetLanguageCode: string
  items: BatchItemCandidate[]
  isSaving?: boolean
  onApprove: (approved: Array<{ id: number; translation: string; entity: string; field: string }>) => Promise<void> | void
  onClose: () => void
}

export function BatchApprovalModal({
  isOpen,
  locale,
  entity,
  targetLanguageName,
  targetLanguageCode,
  items: initialItems,
  isSaving = false,
  onApprove,
  onClose,
}: BatchApprovalModalProps) {
  const lab = makeLab(locale)
  const [items, setItems] = useState<BatchItemCandidate[]>([])

  useEffect(() => {
    if (isOpen) {
      setItems([...initialItems])
    }
  }, [isOpen, initialItems])

  if (!isOpen) return null

  const handleTextChange = (id: number, nextVal: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, translation: nextVal } : item)),
    )
  }

  const handleRemove = (id: number) => {
    setItems((prev) => prev.filter((item) => item.id !== id))
  }

  const validItems = items.filter((i) => i.translation.trim().length > 0)

  const handleSubmit = async () => {
    const approved = validItems.map((i) => ({
      id: i.id,
      translation: i.translation.trim(),
      entity: i.entity,
      field: i.field,
    }))
    await onApprove(approved)
  }

  return (
    <div className="hx-modal-overlay" onClick={() => !isSaving && onClose()}>
      <div
        className="hx-modal is-large"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '780px', maxHeight: '85vh' }}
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
              <h3>
                {lab('Batch AI Localization Review', 'የቡድን AI ትርጉም ግምገማ')} · {targetLanguageName} ({targetLanguageCode})
              </h3>
              <p>
                {lab(
                  `Review and adjust Groq AI's suggested translations for ${items.length} ${entity} item(s) before applying.`,
                  `ከመተግበሩ በፊት ለ${items.length} ${entity} ረድፎች የ Groq AI ትርጉሞችን ይገምግሙና ያስተካክሉ።`,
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

        {/* Modal Body: Table of translations */}
        <div className="hx-modal-body" style={{ padding: '16px 20px', overflowY: 'auto' }}>
          {items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '30px 0', color: 'var(--hx-ink-3)' }}>
              <AlertCircle size={24} style={{ margin: '0 auto 8px' }} />
              <p>{lab('No items to localize.', 'ለመተርጎም ምንም ንጥል የለም።')}</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr 36px',
                  gap: '12px',
                  padding: '6px 10px',
                  fontSize: '11px',
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  color: 'var(--hx-ink-3)',
                  borderBottom: '1px solid var(--hx-line)',
                }}
              >
                <span>{lab('Source Text (English)', 'የመጀመሪያ ጽሁፍ (እንግሊዝኛ)')}</span>
                <span>{lab(`Suggested (${targetLanguageName})`, `የቀረበ ትርጉም (${targetLanguageName})`)}</span>
                <span />
              </div>

              {items.map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr 36px',
                    gap: '12px',
                    alignItems: 'center',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    border: '1px solid var(--hx-line)',
                    background: 'var(--hx-surface)',
                  }}
                >
                  <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--hx-ink)' }}>
                    {item.sourceText}
                  </div>
                  <div>
                    <input
                      type="text"
                      className="hx-input"
                      value={item.translation}
                      onChange={(e) => handleTextChange(item.id, e.target.value)}
                      placeholder={lab('Translation…', 'ትርጉም…')}
                      style={{
                        width: '100%',
                        fontSize: '13px',
                        padding: '6px 10px',
                      }}
                    />
                  </div>
                  <div>
                    <button
                      type="button"
                      className="hx-btn hx-btn-ghost hx-btn-tiny"
                      onClick={() => handleRemove(item.id)}
                      title={lab('Exclude this item', 'ይህን ረድፍ አስቀር')}
                      style={{ color: 'var(--hx-ink-3)', padding: 4 }}
                    >
                      <X size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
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
            onClick={handleSubmit}
            disabled={isSaving || validItems.length === 0}
            style={{
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              borderColor: '#059669',
            }}
          >
            <Check size={13} />{' '}
            {isSaving
              ? lab('Applying Batch Translations…', 'የቡድን ትርጉሞችን በመተግበር ላይ…')
              : lab(
                  `Approve & Apply (${validItems.length} items)`,
                  `አጽድቅና ተግብር (${validItems.length} ንጥሎች)`,
                )}
          </button>
        </div>
      </div>
    </div>
  )
}
