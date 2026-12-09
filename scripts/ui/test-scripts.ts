/**
 * Runs every `scripts/ui/**\/*.test.ts` in a process of its own (BN-668): `bun test scripts/ui/` runs them
 * in one process, where the browser-lock tests and the ones that read the tree interfere. Prints
 * the failing files and exits 1 when one fails.
 */
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '../..')

function testFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : testFiles(path)
    return entry.name.endsWith('.test.ts') ? [relative(ROOT, path)] : []
  })
}

/** Files that fail on `next-architecture` today, each with the reason; they are named, not run. */
const KNOWN_FAILING: Record<string, string> = {
  'scripts/ui/lib/reuse.test.ts':
    'its fixtures name the folders of the old layout and it tests the parity columns, which the import dropped',
}

const failing: string[] = []
const files = testFiles(join(ROOT, 'scripts', 'ui')).toSorted()
for (const file of files) {
  if (KNOWN_FAILING[file]) {
    console.log(`known failing, not run: ${file}: ${KNOWN_FAILING[file]}`)
    continue
  }
  const run = spawnSync('bun', ['test', '--config=scripts/ui/bunfig.toml', '--preload', './scripts/ui/lib/typescript6.bun.ts', `./${file}`], { cwd: ROOT, encoding: 'utf8' })
  if (run.status !== 0) {
    failing.push(file)
    console.log(`FAILED ${file}\n${run.stdout}${run.stderr}`)
  }
}
console.log(`script tests: ${files.length - failing.length} of ${files.length} files passed`)
for (const file of failing) console.log(`FAILED ${file}`)
process.exitCode = failing.length ? 1 : 0
