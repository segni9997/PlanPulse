import React from 'react'
import { ShieldCheck } from 'lucide-react'
import { makeLab } from '@/i18n'
import type { Locale } from '@/i18n'
import { ACTION_TONE, GLOSSARY, iconFor, verbFor } from './audit-constants'

export interface AuditGlossaryProps {
  locale: Locale
}

export function AuditGlossary({ locale }: AuditGlossaryProps) {
  const lab = makeLab(locale)

  return (
    <>
      <article className="hx-panel hx-audit-note">
        <ShieldCheck size={18} />
        <div>
          <strong>{lab('Immutable by design', 'በንድፈ ሀሳብ የማይለወጥ')}</strong>
          <p>
            {lab(
              'Audit rows are append-only. Every write endpoint records before and after values, so a change can always be explained.',
              'የምዝገባ ረድፎች ብቻ ይጨመራሉ። እያንዳንዱ የመፃፍ መንገድ የቀድሞውንና የአሁኑን እሴት ይይዛል።',
            )}
          </p>
        </div>
      </article>

      <article className="hx-panel">
        <header className="hx-panel-head">
          <div>
            <h2>{lab('What each event means', 'እያንዳንዱ ክስተት ምን ማለት ነው')}</h2>
            <p>{lab('A short glossary of the trail', 'የመዝገቡ አጭር መግለጫ')}</p>
          </div>
        </header>
        <ul className="hx-glossary">
          {GLOSSARY.map((item) => (
            <li key={item.action}>
              <span className={`hx-audit-icon ${ACTION_TONE[item.action] ?? 'is-slate'}`}>{iconFor(item.action)}</span>
              <div>
                <strong>{verbFor(item.action, lab)}</strong>
                <small>{item.text}</small>
              </div>
            </li>
          ))}
        </ul>
      </article>
    </>
  )
}
