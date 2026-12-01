/**
 * Interface dictionary, filled at runtime from the workspace bootstrap.
 *
 * `Translation` rows with `entity="ui"` turn every `lab('English', …)` call
 * into a data-driven label: the English source string is the key, each
 * language is a column, and a new language needs no code change. This module
 * is the small mutable table `translate()` reads from.
 */

type CopyTable = Record<string, Record<string, string>>

let copy: CopyTable = {}

/** Accept the bootstrap `ui` map (`key -> {language: text}`) and sanitise it. */
export function setInterfaceCopy(next: unknown): void {
  const table: CopyTable = {}
  if (next && typeof next === 'object') {
    for (const [key, value] of Object.entries(next as Record<string, unknown>)) {
      if (!key || !value || typeof value !== 'object') continue
      const row: Record<string, string> = {}
      for (const [language, text] of Object.entries(value as Record<string, unknown>)) {
        if (typeof text === 'string' && text.trim()) row[language] = text
      }
      if (Object.keys(row).length) table[key] = row
    }
  }
  copy = table
}

/** The stored label for this key, or `undefined` when nobody has translated it. */
export function interfaceCopy(locale: string, key: string): string | undefined {
  return copy[key]?.[locale]
}

/** How many keys/languages the loaded table holds — used by the settings screen. */
export function interfaceCopySize(): number {
  return Object.keys(copy).length
}
