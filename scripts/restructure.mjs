/**
 * One-shot: moves the React app into api/ i18n/ layouts/ pages/ components/
 * and rewrites the `@/...` import specifiers that pointed at the old paths.
 * Safe to re-run: missing sources are skipped.
 */
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const src = path.join(root, 'src')

const moves = [
  ['lib/i18n.ts', 'i18n/index.ts'],
  ['lib/api.ts', 'api/client.ts'],
  ['lib/api/hadaf-api.ts', 'api/hadaf-api.ts'],
  ['lib/api/planpulse-api.ts', 'api/planpulse-api.ts'],
  ['lib/store.ts', 'api/store.ts'],
  ['lib/slices/draft-slice.ts', 'api/slices/draft-slice.ts'],
  ['lib/slices/session-slice.ts', 'api/slices/session-slice.ts'],
  ['lib/slices/ui-slice.ts', 'api/slices/ui-slice.ts'],
  ['components/access-view.tsx', 'pages/access-page.tsx'],
  ['components/approvals-view.tsx', 'pages/approvals-page.tsx'],
  ['components/audit-view.tsx', 'pages/audit-page.tsx'],
  ['components/calendar-view.tsx', 'pages/calendar-page.tsx'],
  ['components/login-view.tsx', 'pages/login-page.tsx'],
  ['components/plan-execution-view.tsx', 'pages/execution-page.tsx'],
  ['components/plan-manage.tsx', 'components/plan/plan-manage.tsx'],
  ['components/language-settings.tsx', 'components/settings/language-settings.tsx'],
  ['components/role-scope-builder.tsx', 'components/access/role-scope-builder.tsx'],
  ['components/command-palette.tsx', 'components/shell/command-palette.tsx'],
  ['components/pagination.tsx', 'components/ui/pagination.tsx'],
  ['components/calendar-date-field.tsx', 'components/ui/calendar-date-field.tsx'],
  ['components/planning-dashboard.tsx', 'layouts/app-shell.tsx'],
]

for (const [from, to] of moves) {
  const source = path.join(src, from)
  const target = path.join(src, to)
  if (!fs.existsSync(source)) continue
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.renameSync(source, target)
  console.log(`moved ${from} -> ${to}`)
}

const rewrites = [
  [/from '@\/lib\/api\/hadaf-api'/g, "from '@/api/hadaf-api'"],
  [/from '@\/lib\/api\/planpulse-api'/g, "from '@/api/planpulse-api'"],
  [/from '@\/lib\/api'/g, "from '@/api/client'"],
  [/from '@\/lib\/store'/g, "from '@/api/store'"],
  [/from '@\/lib\/slices\//g, "from '@/api/slices/"],
  [/from '@\/lib\/i18n'/g, "from '@/i18n'"],
  [/from '@\/components\/access-view'/g, "from '@/pages/access-page'"],
  [/from '@\/components\/approvals-view'/g, "from '@/pages/approvals-page'"],
  [/from '@\/components\/audit-view'/g, "from '@/pages/audit-page'"],
  [/from '@\/components\/calendar-view'/g, "from '@/pages/calendar-page'"],
  [/from '@\/components\/login-view'/g, "from '@/pages/login-page'"],
  [/from '@\/components\/plan-execution-view'/g, "from '@/pages/execution-page'"],
  [/from '@\/components\/plan-manage'/g, "from '@/components/plan/plan-manage'"],
  [/from '@\/components\/language-settings'/g, "from '@/components/settings/language-settings'"],
  [/from '@\/components\/role-scope-builder'/g, "from '@/components/access/role-scope-builder'"],
  [/from '@\/components\/command-palette'/g, "from '@/components/shell/command-palette'"],
  [/from '@\/components\/pagination'/g, "from '@/components/ui/pagination'"],
  [/from '@\/components\/calendar-date-field'/g, "from '@/components/ui/calendar-date-field'"],
  [/from '@\/components\/planning-dashboard'/g, "from '@/layouts/app-shell'"],
]

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return walk(full)
    return /\.(ts|tsx)$/.test(entry.name) ? [full] : []
  })
}

let touched = 0
for (const file of walk(src)) {
  const before = fs.readFileSync(file, 'utf8')
  let after = before
  for (const [pattern, replacement] of rewrites) after = after.replace(pattern, replacement)
  if (after !== before) {
    fs.writeFileSync(file, after, 'utf8')
    touched += 1
  }
}
console.log(`rewrote imports in ${touched} files`)
