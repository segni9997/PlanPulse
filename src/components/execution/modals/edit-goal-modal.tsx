import React from 'react'
import { Check, Trash2, X } from 'lucide-react'
import { makeLab } from '@/i18n'
import type { Locale } from '@/i18n'
import { AiTranslateButton } from '@/components/ai'

export interface EditGoalModalProps {
  locale: Locale
  editingGoal: {
    id: number
    title: string
    title_am?: string
    code?: string
    action_count?: number
  } | null
  goalTitle: string
  setGoalTitle: (title: string) => void
  goalTitleAm: string
  setGoalTitleAm: (titleAm: string) => void
  goalBusy: boolean
  onSave: () => Promise<void>
  onDelete: () => Promise<void>
  onClose: () => void
}

export function EditGoalModal({
  locale,
  editingGoal,
  goalTitle,
  setGoalTitle,
  goalTitleAm,
  setGoalTitleAm,
  goalBusy,
  onSave,
  onDelete,
  onClose,
}: EditGoalModalProps) {
  const lab = makeLab(locale)

  if (!editingGoal) return null

  return (
    <div className="hx-modal-overlay" onClick={() => !goalBusy && onClose()}>
      <div className="hx-modal" onClick={(e) => e.stopPropagation()}>
        <div className="hx-modal-head">
          <div>
            <h3>{lab('Edit Outcome / Goal', 'ውጤት / ግብ አርትዕ')}</h3>
            <p>
              {editingGoal.code ? lab(`Code: ${editingGoal.code}`, `ኮድ፦ ${editingGoal.code}`) : ''}{' '}
              {editingGoal.action_count
                ? `· ${lab(`${editingGoal.action_count} job(s) assigned`, `${editingGoal.action_count} ስራዎች ተመድበዋል`)}`
                : ''}
            </p>
          </div>
          <button
            type="button"
            className="hx-modal-close"
            onClick={() => !goalBusy && onClose()}
            aria-label={lab('Close', 'ዝጋ')}
          >
            <X size={16} />
          </button>
        </div>
        <div className="hx-modal-body">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--hx-ink-2)' }}>
              {lab('Multilingual Outcome Names', 'የብዙ ቋንቋ የውጤት ስሞች')}
            </span>
            <AiTranslateButton
              text={goalTitle || goalTitleAm}
              entity="goal"
              objectId={editingGoal.id}
              field="title"
              locale={locale}
              showLabel
              size="tiny"
              onApproved={(translations, detectedSource) => {
                if (translations.en && (!goalTitle || detectedSource !== 'en')) {
                  setGoalTitle(translations.en)
                }
                if (translations.am && (!goalTitleAm || detectedSource !== 'am')) {
                  setGoalTitleAm(translations.am)
                }
              }}
            />
          </div>
          <label className="hx-field">
            <span className="hx-field-label">{lab('Outcome Title (English)', 'የውጤት ስም (እንግሊዝኛ)')}</span>
            <input
              type="text"
              className="hx-input"
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              placeholder={lab('Outcome title…', 'የውጤት ስም…')}
              autoFocus
            />
          </label>
          <label className="hx-field">
            <span className="hx-field-label">{lab('Outcome Title (Amharic)', 'የውጤት ስም (አማርኛ)')}</span>
            <input
              type="text"
              className="hx-input"
              value={goalTitleAm}
              onChange={(e) => setGoalTitleAm(e.target.value)}
              placeholder={lab('Amharic title…', 'የአማርኛ ስም…')}
            />
          </label>
        </div>
        <div className="hx-modal-foot" style={{ justifyContent: 'space-between' }}>
          <button
            type="button"
            className="hx-btn hx-btn-danger"
            onClick={onDelete}
            disabled={goalBusy}
          >
            <Trash2 size={13} /> {lab('Delete Outcome', 'ውጤቱን አጥፋ')}
          </button>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="hx-btn hx-btn-ghost"
              onClick={onClose}
              disabled={goalBusy}
            >
              {lab('Cancel', 'ሰርዝ')}
            </button>
            <button
              type="button"
              className="hx-btn hx-btn-primary"
              onClick={onSave}
              disabled={goalBusy || !goalTitle.trim()}
            >
              <Check size={13} /> {goalBusy ? lab('Saving…', 'በማስቀመጥ…') : lab('Save Changes', 'ለውጦችን መዝግብ')}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
