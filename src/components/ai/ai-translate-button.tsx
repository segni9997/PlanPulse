import React, { useState } from 'react'
import { Sparkles, Loader2 } from 'lucide-react'
import { makeLab } from '@/i18n'
import type { Locale } from '@/i18n'
import { useWorkspace } from '@/components/workspace-provider'
import { useLocalizeTextMutation, useApplyTranslationsMutation } from '@/api/hadaf-api'
import { TranslationApprovalModal } from './translation-approval-modal'

export interface AiTranslateButtonProps {
  text: string
  entity?: 'goal' | 'action' | 'office' | 'cluster' | 'role' | 'unit' | 'month' | 'ui' | string
  context?: string
  objectId?: number
  field?: string
  locale: Locale
  disabled?: boolean
  size?: 'tiny' | 'small' | 'default'
  showLabel?: boolean
  onApproved: (translations: Record<string, string>, detectedSource: string) => void | Promise<void>
  className?: string
  title?: string
}

export function AiTranslateButton({
  text,
  entity = 'goal',
  context,
  objectId,
  field = 'title',
  locale,
  disabled = false,
  size = 'tiny',
  showLabel = false,
  onApproved,
  className = '',
  title,
}: AiTranslateButtonProps) {
  const lab = makeLab(locale)
  const { notify } = useWorkspace()

  const [localizeText, { isLoading: isLocalizing }] = useLocalizeTextMutation()
  const [applyTranslations, { isLoading: isApplying }] = useApplyTranslationsMutation()

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [detectedSource, setDetectedSource] = useState('en')
  const [candidateTranslations, setCandidateTranslations] = useState<Record<string, string>>({})

  const handleClick = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()

    const trimmed = text.trim()
    if (!trimmed) {
      notify(
        lab(
          'Please enter text first to translate with AI.',
          'በ AI ለመተርጎም እባክዎ መጀመሪያ ጽሁፍ ያስገቡ።',
        ),
      )
      return
    }

    try {
      const response = await localizeText({
        text: trimmed,
        entity,
        context: context || `${entity} title and description`,
      }).unwrap()

      setDetectedSource(response.detected_source_language)
      setCandidateTranslations(response.translations || {})
      setIsModalOpen(true)
    } catch (err: any) {
      const detail =
        err?.data?.detail ||
        err?.data?.error ||
        err?.message ||
        lab('AI localization failed. Check server log.', 'የ AI ትርጉም አልተሳካም። የአገልጋይ ምዝገባን ያረጋግጡ።')
      notify(detail)
    }
  }

  const handleApprove = async (approvedTranslations: Record<string, string>) => {
    try {
      // If objectId is present, automatically persist non-primary translations to database
      if (objectId && objectId > 0) {
        const payload = Object.entries(approvedTranslations)
          .filter(([_, val]) => val && val.trim().length > 0)
          .map(([lang, val]) => ({
            entity,
            object_id: objectId,
            field,
            language: lang,
            text: val.trim(),
          }))

        if (payload.length > 0) {
          await applyTranslations({ translations: payload }).unwrap()
        }
      }

      await onApproved(approvedTranslations, detectedSource)
      setIsModalOpen(false)
      notify(lab('Translations approved & applied!', 'ትርጉሞች ጸድቀው ተተግብረዋል!'))
    } catch (err: any) {
      const detail =
        err?.data?.detail ||
        err?.message ||
        lab('Failed to apply approved translations.', 'የጸደቁትን ትርጉሞች መተግበር አልተቻለም።')
      notify(detail)
    }
  }

  const btnClass = size === 'tiny' ? 'hx-btn hx-btn-tiny' : size === 'small' ? 'hx-btn hx-btn-sm' : 'hx-btn'

  return (
    <>
      <button
        type="button"
        className={`${btnClass} ${className}`}
        onClick={handleClick}
        disabled={disabled || isLocalizing}
        title={
          title ||
          lab(
            'Auto-translate with Groq AI into all workspace languages',
            'በ Groq AI ወደ ሁሉም የስራ ቦታ ቋንቋዎች በራስ ሰር ተርጉም',
          )
        }
        aria-label={lab('Translate with AI', 'በ AI ተርጉም')}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
          color: isLocalizing ? 'var(--hx-ink-3)' : '#059669',
          borderColor: 'rgba(16, 185, 129, 0.3)',
          background: 'rgba(16, 185, 129, 0.06)',
        }}
      >
        {isLocalizing ? (
          <Loader2 size={size === 'tiny' ? 12 : 14} className="hx-spin" />
        ) : (
          <Sparkles size={size === 'tiny' ? 12 : 14} />
        )}
        {showLabel && (
          <span>
            {isLocalizing
              ? lab('Translating…', 'በመተርጎም ላይ…')
              : lab('AI Translate', 'በ AI ተርጉም')}
          </span>
        )}
      </button>

      <TranslationApprovalModal
        isOpen={isModalOpen}
        locale={locale}
        sourceText={text}
        detectedSourceLanguage={detectedSource}
        initialTranslations={candidateTranslations}
        entity={entity}
        field={field}
        isSaving={isApplying}
        onApprove={handleApprove}
        onClose={() => setIsModalOpen(false)}
      />
    </>
  )
}
