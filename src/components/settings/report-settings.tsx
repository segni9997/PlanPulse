'use client'

/**
 * The cut-offs and the palette that give every report its colours.
 *
 * One rule feeds the weekly bars, the cluster and office tables and the status
 * column of the Excel file, so a saved number or colour changes all three at
 * once. The preview below the fields uses the values being typed, not the saved
 * ones, so the reader sees the bands before committing them.
 */

import { useEffect, useState } from 'react'
import { Save, SlidersHorizontal } from 'lucide-react'

import { makeLab } from '@/i18n'
import type { Locale } from '@/i18n'
import { thresholdInputSchema } from '@/lib/schemas'
import type { ThresholdInput, Thresholds } from '@/lib/schemas'

interface Props {
  locale: Locale
  thresholds: Thresholds
  canEdit: boolean
  saving: boolean
  onSave: (input: ThresholdInput) => Promise<boolean>
}

/** The three bands, in the order they sit on the percentage scale. */
const BANDS = [
  { field: 'on_track_color', label: 'On track', labelAm: 'በትርፍ ጊዜ' },
  { field: 'at_risk_color', label: 'At risk', labelAm: 'አደጋ ላይ' },
  { field: 'lagging_color', label: 'Lagging', labelAm: 'ወደኋላ' },
] as const

type ColorField = (typeof BANDS)[number]['field']

export function ReportSettings({ locale, thresholds, canEdit, saving, onSave }: Props) {
  const lab = makeLab(locale)
  const [green, setGreen] = useState(String(thresholds.green_min))
  const [amber, setAmber] = useState(String(thresholds.amber_min))
  const [colors, setColors] = useState<Record<ColorField, string>>({
    on_track_color: thresholds.on_track_color,
    at_risk_color: thresholds.at_risk_color,
    lagging_color: thresholds.lagging_color,
  })

  // A save from another tab (or the first server read) rewrites the fields.
  useEffect(() => {
    setGreen(String(thresholds.green_min))
    setAmber(String(thresholds.amber_min))
    setColors({
      on_track_color: thresholds.on_track_color,
      at_risk_color: thresholds.at_risk_color,
      lagging_color: thresholds.lagging_color,
    })
  }, [
    thresholds.green_min,
    thresholds.amber_min,
    thresholds.on_track_color,
    thresholds.at_risk_color,
    thresholds.lagging_color,
  ])

  const greenValue = Number.parseInt(green, 10)
  const amberValue = Number.parseInt(amber, 10)
  const parsed = thresholdInputSchema.safeParse({ green_min: greenValue, amber_min: amberValue, ...colors })
  const dirty =
    greenValue !== thresholds.green_min ||
    amberValue !== thresholds.amber_min ||
    BANDS.some((band) => colors[band.field].toLowerCase() !== thresholds[band.field].toLowerCase())
  const blocked = !dirty || !parsed.success || saving

  function save() {
    if (!parsed.success) return
    void onSave(parsed.data)
  }

  const bandText = (value: number) => (Number.isNaN(value) ? '–' : String(value))

  return (
    <article className="hx-panel hx-settings-panel">
      <header className="hx-panel-head">
        <div>
          <h2 className="hx-panel-title">
            <SlidersHorizontal size={16} /> {lab('Status thresholds', 'የሁኔታ ገደቦች')}
          </h2>
          <p>
            {lab(
              'Bars, tables and the Excel file colour a percentage by these two numbers and these three colours.',
              'አሞሌዎች፣ ሠንጠረዦችና የExcel ፋይል በመቶኛውን በእነዚህ ሁለት ቁጥሮችና በሦስቱ ቀለሞች ይቀላቅላሉ።',
            )}
          </p>
        </div>
        <span className="hx-pill">
          {lab(`On track ≥ ${thresholds.green_min}%`, `በትርፍ ጊዜ ≥ ${thresholds.green_min}%`)}
        </span>
      </header>

      <div className="hx-threshold-fields">
        <label className="hx-threshold-field">
          <span>{lab('On track at or above', 'ከዚህ በላይ በትርፍ ጊዜ')}</span>
          <div className="hx-threshold-input">
            <input
              type="number"
              min={1}
              max={100}
              step={1}
              value={green}
              disabled={!canEdit}
              onChange={(event) => setGreen(event.target.value)}
              aria-label={lab('On-track percentage', 'የበትርፍ ጊዜ መቶኛ')}
            />
            <b>%</b>
          </div>
        </label>
        <label className="hx-threshold-field">
          <span>{lab('At risk at or above', 'ከዚህ በላይ አደጋ ላይ')}</span>
          <div className="hx-threshold-input">
            <input
              type="number"
              min={0}
              max={99}
              step={1}
              value={amber}
              disabled={!canEdit}
              onChange={(event) => setAmber(event.target.value)}
              aria-label={lab('At-risk percentage', 'የአደጋ ላይ መቶኛ')}
            />
            <b>%</b>
          </div>
        </label>
      </div>

      <div className="hx-colour-fields">
        {BANDS.map((band) => (
          <label key={band.field} className="hx-colour-field">
            <span>{lab(band.label, band.labelAm)}</span>
            <div className="hx-colour-input">
              <input
                type="color"
                value={colors[band.field]}
                disabled={!canEdit}
                onChange={(event) => setColors((current) => ({ ...current, [band.field]: event.target.value }))}
                aria-label={lab(`${band.label} colour`, `የ${band.labelAm} ቀለም`)}
              />
              <code>{colors[band.field].toUpperCase()}</code>
            </div>
          </label>
        ))}
      </div>

      <ul className="hx-threshold-preview">
        <li
          className="is-on"
          style={{ color: colors.on_track_color, borderColor: colors.on_track_color, background: '#fff' }}
        >
          <i style={{ background: colors.on_track_color }} />{' '}
          {lab(`On track ≥ ${bandText(greenValue)}%`, `በትርፍ ጊዜ ≥ ${bandText(greenValue)}%`)}
        </li>
        <li
          className="is-risk"
          style={{ color: colors.at_risk_color, borderColor: colors.at_risk_color, background: '#fff' }}
        >
          <i style={{ background: colors.at_risk_color }} />{' '}
          {lab(
            `At risk ${bandText(amberValue)}–${bandText(greenValue)}%`,
            `አደጋ ላይ ${bandText(amberValue)}–${bandText(greenValue)}%`,
          )}
        </li>
        <li
          className="is-lag"
          style={{ color: colors.lagging_color, borderColor: colors.lagging_color, background: '#fff' }}
        >
          <i style={{ background: colors.lagging_color }} />{' '}
          {lab(`Lagging below ${bandText(amberValue)}%`, `ከ${bandText(amberValue)}% በታች ወደኋላ`)}
        </li>
      </ul>

      {!parsed.success && (
        <p className="hx-error">
          {lab(
            'Both cut-offs must be whole numbers from 0 to 100, with on-track above at-risk, and every colour a six-digit hex value.',
            'ሁለቱም ገደቦች ከ0 እስከ 100 የሆኑ ሙሉ ቁጥሮች መሆን አለባቸው፤ የበትርፍ ጊዜ ገደብ ከአደጋ ላይ ገደብ በላይ ይሁን፣ እያንዳንዱም ቀለም ስድስት አሃዝ hex ይሁን።',
          )}
        </p>
      )}

      <div className="hx-threshold-foot">
        <p>
          {canEdit
            ? lab('One setting for the whole workspace.', 'ለመላው የስራ ቦታ አንድ ቅንብር።')
            : lab(
                'Only a role that exports the report and updates the plan can change these numbers and colours.',
                'እነዚህን ቁጥሮችና ቀለሞች ማሻሻል የሚችለው ሪፖርቱን የሚያወጣና እቅዱን የሚያሻሽል ሚና ብቻ ነው።',
              )}
        </p>
        <button className="hx-btn hx-btn-primary" onClick={save} disabled={!canEdit || blocked} type="button">
          <Save size={15} /> {saving ? lab('Saving…', 'በማስቀመጥ ላይ…') : lab('Save thresholds', 'ገደቦቹን አስቀምጥ')}
        </button>
      </div>
    </article>
  )
}
