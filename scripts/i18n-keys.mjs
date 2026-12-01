/**
 * Build `src/i18n/ui-keys.json` from the source tree.
 *
 * Every screen writes English as the source string (`lab('Save', 'አስቀምጥ')`);
 * that English string is the key the interface dictionary is stored under.
 * This script inventories the literals — together with the copy that already
 * exists in code (the inline Amharic argument and the Afaan Oromoo dictionary)
 * — so `manage.py sync_ui_strings` can create one row per label and fill the
 * languages that are already written, leaving the rest to the Languages tab.
 *
 * Run with `npm run i18n:keys` after adding or renaming a label.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = path.join(root, 'src')
const output = path.join(src, 'i18n', 'ui-keys.json')

/** `lab('English', 'አማርኛ')` and its double-quoted / apostrophe-escaped forms. */
const pairPatterns = [
  /\blab\(\s*'((?:\\.|[^'\\])*)'\s*,\s*'((?:\\.|[^'\\])*)'/g,
  /\blab\(\s*"((?:\\.|[^"\\])*)"\s*,\s*"((?:\\.|[^"\\])*)"/g,
]

/** `lab('English')`, `lab(\`English\`)`, `translate(locale, 'English')`. */
const singlePatterns = [
  /\blab\(\s*'((?:\\.|[^'\\])*)'\s*[,)]/g,
  /\blab\(\s*"((?:\\.|[^"\\])*)"\s*[,)]/g,
  /\blab\(\s*`([^`$]*)`\s*[,)]/g,
  /\btranslate\(\s*[^,]+,\s*'((?:\\.|[^'\\])*)'/g,
]

const unescape = (value) =>
  value
    .replace(/\\'/g, "'")
    .replace(/\\"/g, '"')
    .replace(/\\n/g, ' ')
    .trim()

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return walk(full)
    return /\.(ts|tsx)$/.test(entry.name) ? [full] : []
  })
}

/** Load `OM_TEXT` straight from the TypeScript dictionary, without a build. */
async function loadStaticDictionaries() {
  const entry = path.join(src, 'i18n', 'index.ts')
  const source = fs.readFileSync(entry, 'utf8')
  // The runtime table is irrelevant here and would not resolve from a temp file.
  const js = ts
    .transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
    })
    .outputText.split('\n')
    .filter((line) => !line.includes("'./runtime'"))
    .join('\n')
  const temp = path.join(os.tmpdir(), `planpulse-i18n-${process.pid}.mjs`)
  fs.writeFileSync(temp, js, 'utf8')
  try {
    const module = await import(pathToFileURL(temp).href)
    return module.STATIC_TEXT ?? {}
  } finally {
    fs.rmSync(temp, { force: true })
  }
}

const staticText = await loadStaticDictionaries()
const keys = new Map()

function register(key, context, copy) {
  if (!key || key.length > 240) return
  const row = keys.get(key) ?? { key, context, copy: {} }
  for (const [language, text] of Object.entries(copy)) {
    if (text && !row.copy[language]) row.copy[language] = text
  }
  keys.set(key, row)
}

for (const file of walk(src)) {
  const source = fs.readFileSync(file, 'utf8')
  const context = path.relative(src, file).replace(/\\/g, '/').replace(/\.(ts|tsx)$/, '')
  if (context.startsWith('i18n/')) continue

  for (const pattern of pairPatterns) {
    for (const match of source.matchAll(pattern)) {
      register(unescape(match[1]), context, { am: unescape(match[2]) })
    }
  }
  for (const pattern of singlePatterns) {
    for (const match of source.matchAll(pattern)) {
      register(unescape(match[1]), context, {})
    }
  }
}

// Afaan Oromoo ships as one dictionary keyed by the same English strings.
for (const [language, dictionary] of Object.entries(staticText)) {
  for (const [key, text] of Object.entries(dictionary ?? {})) {
    if (keys.has(key)) register(key, keys.get(key).context, { [language]: text })
  }
}

const rows = [...keys.values()].sort((a, b) => a.key.localeCompare(b.key))
const withCopy = rows.filter((row) => Object.keys(row.copy).length).length

fs.writeFileSync(
  output,
  `${JSON.stringify({ generatedAt: new Date().toISOString(), count: rows.length, keys: rows }, null, 2)}\n`,
  'utf8',
)
console.log(
  `${rows.length} interface keys (${withCopy} with existing copy) written to ${path.relative(root, output)}`,
)
