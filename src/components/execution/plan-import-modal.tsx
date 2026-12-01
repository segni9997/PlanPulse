'use client'

import React, { useState } from 'react'
import {
  Download,
  Upload,
  AlertCircle,
  CheckCircle2,
  X,
  Loader2,
} from 'lucide-react'
import { toast } from 'sonner'
import { makeLab } from '@/i18n'
import type { Locale } from '@/i18n'
import { API_URL, getToken } from '@/api/client'
import { useImportPlanExcelMutation } from '@/api/hadaf-api'
import { errorMessage } from '@/api/client'

interface PlanImportModalProps {
  locale: Locale
  open: boolean
  onClose: () => void
  currentQuarterLabel?: string
  onQuarterImported?: (quarterId: number) => void
}

export function PlanImportModal({
  locale,
  open,
  onClose,
  currentQuarterLabel,
  onQuarterImported,
}: PlanImportModalProps) {
  const lab = makeLab(locale)
  // Excel state
  const [file, setFile] = useState<File | null>(null)
  const [importExcel, { isLoading: isExcelLoading }] = useImportPlanExcelMutation()
  const [excelResult, setExcelResult] = useState<{
    success: boolean
    imported_actions: number
    imported_goals: number
    imported_quarters: number
    quarter_ids: number[]
  } | null>(null)
  const [excelError, setExcelError] = useState<string | null>(null)

  if (!open) return null

  const handleDownloadTemplate = async () => {
    try {
      const token = getToken()
      const response = await fetch(`${API_URL}/api/plan/template/`, {
        headers: token
          ? { Authorization: token.toLowerCase().startsWith('bearer ') ? token : `Bearer ${token}` }
          : {},
        credentials: 'include',
      })
      if (!response.ok) {
        const body = await response.json()
        throw new Error(typeof body.detail === 'string' ? body.detail : `Template download failed (${response.status}).`)
      }

      const url = URL.createObjectURL(await response.blob())
      const link = document.createElement('a')
      link.href = url
      link.download = 'execution_plan_template.xlsx'
      link.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const handleExcelSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!file) {
      setExcelError(lab('Please select an Excel file to upload.', 'እባክዎ የሚጫን Excel ፋይል ይምረጡ።'))
      return
    }

    setExcelError(null)
    setExcelResult(null)

    const formData = new FormData()
    formData.append('file', file)

    try {
      const res = await importExcel(formData).unwrap()
      setExcelResult(res)
      if (res.quarter_ids[0]) onQuarterImported?.(res.quarter_ids[0])
      toast.success(
        lab(
          `Imported ${res.imported_actions} actions across ${res.imported_quarters} quarters.`,
          `${res.imported_quarters} ሩብ ዓመታት ውስጥ ${res.imported_actions} ተግባራት ገብተዋል።`
        )
      )
    } catch (err) {
      const msg = errorMessage(err)
      setExcelError(msg)
      toast.error(msg)
    }
  }

  return (
    <div className="hx-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="hx-modal-card is-wide"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '680px', width: '100%' }}
      >
        <div className="hx-modal-head">
          <div>
            <h3>{lab('Import 90-Day Plan', 'የ90 ቀናት እቅድ አስመጣ')}</h3>
            <p className="hx-muted">
              {currentQuarterLabel
                ? lab(`Active Cycle: ${currentQuarterLabel}`, `ገባሪ ዙር፡ ${currentQuarterLabel}`)
                : lab('Populate goals, objectives, and weekly targets', 'ግቦችን፣ ዓላማዎችንና ሳምንታዊ ዒላማዎችን ያሟሉ')}
            </p>
          </div>
          <button type="button" className="hx-btn-icon" onClick={onClose} title="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleExcelSubmit} className="hx-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ background: 'var(--hx-surface-sunken)', padding: '14px', borderRadius: '8px', border: '1px solid var(--hx-border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <strong style={{ fontSize: '13px' }}>
                  {lab('1. Download Standardized Template', '1. ቋሚውን የExcel ቅጽ ያውርዱ')}
                </strong>
                <button
                  type="button"
                  className="hx-btn hx-btn-secondary"
                  onClick={handleDownloadTemplate}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <Download size={14} />
                  {lab('Download Template (.xlsx)', 'የእቅድ ቅጽ አውርድ (.xlsx)')}
                </button>
              </div>
              <p className="hx-muted" style={{ fontSize: '12px', margin: 0, lineHeight: 1.5 }}>
                {lab(
                  'Use one row per action per quarter. Enter the fiscal year and quarter number on every row; repeat an action on separate rows for additional quarters or years.',
                  'ለእያንዳንዱ ተግባር በእያንዳንዱ ሩብ ዓመት አንድ ረድፍ ይጠቀሙ። በእያንዳንዱ ረድፍ የበጀት ዓመቱንና የሩብ ዓመቱን ቁጥር ያስገቡ። ለተጨማሪ ሩብ ዓመታት ወይም ዓመታት ተግባሩን በተለየ ረድፍ ይድገሙ።'
                )}
              </p>
            </div>

            <div>
              <label style={{ display: 'block', fontWeight: 600, fontSize: '13px', marginBottom: '6px' }}>
                {lab('2. Select Completed File', '2. የተሞላውን ፋይል ይምረጡ')}
              </label>
              <input
                type="file"
                accept=".xlsx"
                className="hx-builder-input"
                style={{ padding: '8px' }}
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    setFile(e.target.files[0])
                    setExcelError(null)
                  }
                }}
              />
              <small className="hx-muted" style={{ display: 'block', marginTop: '4px', fontSize: '11px' }}>
                {lab(
                  'Enter the matching Fiscal Year and Quarter (1–4) on each row. Weeks 1–12 must add up exactly to that quarter’s target. Add comma-separated tags to search for the plan later.',
                  'በእያንዳንዱ ረድፍ ተዛማጅ የበጀት ዓመትና ሩብ ዓመት (1–4) ያስገቡ። የ1–12 ሳምንታት ድምር ከዚያ ሩብ ዓመት ዒላማ ጋር እኩል መሆን አለበት። በኋላ ዕቅዱን ለመፈለግ መለያዎችን በኮማ ይለዩ።'
                )}
              </small>
            </div>

            {excelError && (
              <div className="hx-alert is-error" style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <AlertCircle size={16} />
                <span>{excelError}</span>
              </div>
            )}

            {excelResult && (
              <div className="hx-alert is-success" style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <CheckCircle2 size={16} />
                <span>
                  {lab(
                    `Imported ${excelResult.imported_actions} actions and ${excelResult.imported_goals} goals across ${excelResult.imported_quarters} quarters.`,
                    `${excelResult.imported_quarters} ሩብ ዓመታት ውስጥ ${excelResult.imported_actions} ተግባራት እና ${excelResult.imported_goals} ግቦች ገብተዋል።`
                  )}
                </span>
              </div>
            )}

            <div className="hx-modal-foot" style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '12px' }}>
              <button type="button" className="hx-btn hx-btn-ghost" onClick={onClose}>
                {lab('Cancel', 'ይቅር')}
              </button>
              <button
                type="submit"
                className="hx-btn hx-btn-primary"
                disabled={!file || isExcelLoading}
              >
                {isExcelLoading ? (
                  <>
                    <Loader2 size={15} className="hx-spin" />
                    {lab('Importing…', 'በማስመጣት ላይ…')}
                  </>
                ) : (
                  <>
                    <Upload size={15} />
                    {lab('Import Excel Plan', 'የExcel እቅድ አስመጣ')}
                  </>
                )}
              </button>
            </div>
          </form>
      </div>
    </div>
  )
}
