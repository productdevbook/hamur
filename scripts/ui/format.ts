import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

const baseline: Record<string, string> = JSON.parse(
  readFileSync(resolve(import.meta.dirname, 'reports/format-baseline.json'), 'utf8'),
)

const args = process.argv.slice(2)
const paths = args.filter((arg) => arg !== '--all')
if (!paths.length) throw new Error('Expected at least one format input')
for (const path of paths) {
  if (!existsSync(path)) throw new Error(`Missing format input: ${path}`)
}

const unchanged = Object.entries(baseline)
  .filter(
    ([file, hash]) =>
      existsSync(file) && createHash('sha256').update(readFileSync(file)).digest('hex') === hash,
  )
  .map(([file]) => `!${file}`)

const all = args.includes('--all')
if (!all)
  console.log(`Checking formatting with ${unchanged.length} unchanged baseline files excluded.`)
const result = spawnSync(
  'scripts/ui/node_modules/.bin/oxfmt',
  [
    '-c',
    'scripts/ui/oxfmt.config.json',
    '--check',
    ...paths,
    ...(all ? [] : unchanged),
  ],
  { stdio: 'inherit' },
)
if (result.error) throw result.error
process.exitCode = result.status ?? 1
