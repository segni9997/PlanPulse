import { useEffect, useState } from 'react'
import { CheckSquare, FileText, Presentation, Printer, Square, X } from 'lucide-react'
import { makeLab } from '@/i18n'
import type { Locale } from '@/i18n'

export const REPORT_SECTION_OPTIONS = [
  { id: 'cover_page', en: '1. Cover Page', am: '1. የሽፋን ገጽ' },
  { id: 'executive_summary', en: '2. Executive Summary', am: '2. ማጠቃለያ መግለጫ' },
  { id: 'table_of_contents', en: '3. Table of Contents (Dynamic)', am: '3. ማውጫ (ተለዋዋጭ)' },
  { id: 'organizational_overview', en: '4. Organizational Overview', am: '4. የተቋማዊ መዋቅር አጠቃላይ እይታ' },
  { id: 'overall_summary', en: '5. Overall Performance Summary', am: '5. አጠቃላይ የአፈጻጸም ማጠቃለያ' },
  { id: 'cluster_analysis', en: '6. Cluster Performance Analysis', am: '6. የክላስተር አፈጻጸም ትንተና' },
  { id: 'office_analysis', en: '7. Office Performance Analysis', am: '7. የጽ/ቤት አፈጻጸም ትንተና' },
  { id: 'woreda_analysis', en: '8. Woreda Performance Analysis', am: '8. የወረዳ አፈጻጸም ትንተና' },
  { id: 'planned_vs_actual', en: '9. Planned vs. Actual Execution', am: '9. የዕቅድ እና የክንውን ንጽጽር' },
  { id: 'achievement_analysis', en: '10. Achievement Percentage Analysis', am: '10. የአፈጻጸም መቶኛ ትንተና' },
  { id: 'charts', en: '11. Charts and Graphs', am: '11. ግራፎች እና ቻርቶች' },
  { id: 'trends', en: '12. Performance Trends', am: '12. የአፈጻጸም አዝማሚያዎች' },
  { id: 'forecasting', en: '13. Forecasting and Predictions', am: '13. ትንበያ እና ግምት' },
  { id: 'challenges_gaps', en: '14. Challenges and Performance Gaps', am: '14. ተግዳሮቶች እና ክፍተቶች' },
  { id: 'ai_insights', en: '15. AI-Generated Insights', am: '15. በAI የተፈጠሩ ግንዛቤዎች' },
  { id: 'recommendations', en: '16. Recommendations', am: '16. ምክረ ሃሳቦች' },
  { id: 'detailed_tables', en: '17. Detailed Execution Tables', am: '17. ዝርዝር የአፈጻጸም ሰንጠረዦች' },
  { id: 'conclusion', en: '18. Conclusion', am: '18. መደምደሚያ' },
] as const

export function ReportConfigModal({
  open,
  locale,
  initialFormat,
  initialLevel,
  onClose,
  onGenerate,
}: {
  open: boolean
  locale: Locale
  initialFormat: 'docx' | 'pdf' | 'pptx'
  initialLevel: 'overall' | 'cluster' | 'office'
  onClose: () => void
  onGenerate: (opts: {
    format: 'docx' | 'pdf' | 'pptx'
    level: 'overall' | 'cluster' | 'office'
    sections: string[]
    includeAi: boolean
  }) => void
}) {
  const lab = makeLab(locale)
  const [format, setFormat] = useState<'docx' | 'pdf' | 'pptx'>(initialFormat)
  const [level, setLevel] = useState<'overall' | 'cluster' | 'office'>(initialLevel)
  const [selected, setSelected] = useState<string[]>(
    REPORT_SECTION_OPTIONS.filter((s) => (initialFormat !== 'docx' && initialFormat !== 'pptx') || s.id !== 'detailed_tables').map((s) => s.id),
  )
  const [includeAi, setIncludeAi] = useState(true)

  useEffect(() => {
    setFormat(initialFormat)
    setLevel(initialLevel)
    if (initialFormat === 'docx' || initialFormat === 'pptx') {
      setSelected(REPORT_SECTION_OPTIONS.filter((s) => s.id !== 'detailed_tables').map((s) => s.id))
    } else {
      setSelected(REPORT_SECTION_OPTIONS.map((s) => s.id))
    }
  }, [initialFormat, initialLevel, open])

  if (!open) return null

  function toggleSection(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
  }

  return (
    <div className="hx-modal-backdrop" role="dialog" aria-modal="true">
      <div className="hx-modal" style={{ maxWidth: 680 }}>
        <header className="hx-modal-head">
          <div>
            <h3>{lab('Report Configuration & Content Selection', 'የሪፖርት ይዘት ማዋቀሪያ')}</h3>
            <p className="hx-muted" style={{ margin: 0 }}>
              {lab(
                'Choose sections to include. The Table of Contents updates automatically.',
                'የሚካተቱ ክፍሎችን ይምረጡ። ማውጫው በራስ-ሰር ይዘጋጃል።',
              )}
            </p>
          </div>
          <button type="button" className="hx-icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </header>

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', margin: '12px 0' }}>
          <label style={{ display: 'grid', gap: 4 }}>
            <span>{lab('Output format', 'የፋይል ቅርጸት')}</span>
            <select
              className="hx-select"
              value={format}
              onChange={(e) => {
                const next = e.target.value as 'docx' | 'pdf' | 'pptx'
                setFormat(next)
                if (next === 'docx' || next === 'pptx') {
                  setSelected((prev) => prev.filter((id) => id !== 'detailed_tables'))
                }
              }}
            >
              <option value="docx">{lab('Word (.docx)', 'Word (.docx)')}</option>
              <option value="pdf">{lab('PDF (Print-ready)', 'PDF (ለህትመት ዝግጁ)')}</option>
              <option value="pptx">{lab('PowerPoint (.pptx)', 'PowerPoint (.pptx)')}</option>
            </select>
          </label>
          <label style={{ display: 'grid', gap: 4 }}>
            <span>{lab('Reporting level', 'የሪፖርት ደረጃ')}</span>
            <select
              className="hx-select"
              value={level}
              onChange={(e) => setLevel(e.target.value as 'overall' | 'cluster' | 'office')}
            >
              <option value="overall">{lab('Overall', 'አጠቃላይ')}</option>
              <option value="cluster">{lab('Cluster level', 'የክላስተር ደረጃ')}</option>
              <option value="office">{lab('Office level', 'የጽ/ቤት ደረጃ')}</option>
            </select>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, alignSelf: 'end', paddingBottom: 6 }}>
            <input type="checkbox" checked={includeAi} onChange={(e) => setIncludeAi(e.target.checked)} />
            <span>{lab('Include AI narrative insights', 'የAI ትንተና አካትት')}</span>
          </label>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
          <button
            type="button"
            className="hx-btn hx-btn-ghost"
            onClick={() => setSelected(REPORT_SECTION_OPTIONS.map((s) => s.id))}
          >
            <CheckSquare size={14} /> {lab('Select all', 'ሁሉንም ምረጥ')}
          </button>
          <button type="button" className="hx-btn hx-btn-ghost" onClick={() => setSelected([])}>
            <Square size={14} /> {lab('Clear all', 'ሁሉንም አጽዳ')}
          </button>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
            gap: 8,
            maxHeight: 300,
            overflowY: 'auto',
            padding: 8,
            border: '1px solid var(--hx-line)',
            borderRadius: 8,
          }}
        >
          {REPORT_SECTION_OPTIONS.map((sec) => (
            <label key={sec.id} style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={selected.includes(sec.id)}
                onChange={() => toggleSection(sec.id)}
              />
              <span>{locale === 'am' ? sec.am : sec.en}</span>
            </label>
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
          <button type="button" className="hx-btn hx-btn-ghost" onClick={onClose}>
            {lab('Cancel', 'ሰርዝ')}
          </button>
          <button
            type="button"
            className="hx-btn hx-btn-primary"
            disabled={selected.length === 0}
            onClick={() => onGenerate({ format, level, sections: selected, includeAi })}
          >
            {format === 'docx' ? <FileText size={14} /> : format === 'pptx' ? <Presentation size={14} /> : <Printer size={14} />}
            {format === 'docx'
              ? lab('Generate Word (.docx)', 'Word (.docx) አውጣ')
              : format === 'pptx'
                ? lab('Generate PowerPoint (.pptx)', 'PowerPoint (.pptx) አውጣ')
                : lab('Generate PDF', 'PDF አውጣ')}
          </button>
        </div>
      </div>
    </div>
  )
}
