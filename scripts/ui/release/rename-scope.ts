#!/usr/bin/env bun
// Decision 197: renames the project's old name to hamur across every tracked text file.
// Re-run after a merge that brings old names back: `bun scripts/ui/release/rename-scope.ts`.
// `--check` lists the files that would change and exits 1. A line containing `rename-scope:keep`
// is left as written (the decision, BREAKING and architecture rows name the old scope).
import { readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

const OLD = ['base', 'ui', 'next'].join('-')
const OLD_ENV = ['BASE', 'UI', 'NEXT'].join('_')
const OLD_CAMEL = 'baseUi' + 'Next'
const OLD_PROSE = ['Base', 'UI', 'Next'].join(' ')
const KEEP_MARK = 'rename-scope:keep'
const SELF = 'scripts/ui/release/rename-scope.ts'

const keptSlugs = [`useyuva/${OLD}`, `productdevbook/${OLD}`, `/work/${OLD}`]
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
const keptPattern = new RegExp(keptSlugs.map(escape).join('|'), 'g')

const NUL = String.fromCharCode(0)
const keptMark = new RegExp(`${NUL}(\\d+)${NUL}`, 'g')

export function rename(text: string): string {
  return text
    .split('\n')
    .map((line) => {
      if (line.includes(KEEP_MARK)) return line
      const kept: string[] = []
      let out = line.replace(keptPattern, (m) => `${NUL}${kept.push(m) - 1}${NUL}`)
      out = out
        .replaceAll(`@${OLD}`, '@hamur')
        .replaceAll(OLD_ENV, 'HAMUR')
        .replaceAll(OLD_CAMEL, 'hamur')
        .replaceAll(OLD_PROSE, 'hamur')
        .replaceAll(OLD, 'hamur')
      return out.replace(keptMark, (_, i) => kept[Number(i)]!)
    })
    .join('\n')
}

if (import.meta.main) {
  const check = process.argv.includes('--check')
  const files = spawnSync('git', ['ls-files', '-z'], { encoding: 'utf8', maxBuffer: 1 << 28 })
    .stdout.split('\0')
    .filter(Boolean)
    .filter((f) => f !== SELF && f !== 'bun.lock' && !f.startsWith('tests/ui-upstream/react/'))
  const changed: string[] = []
  for (const file of files) {
    let buffer: Buffer
    try {
      buffer = readFileSync(file)
    } catch {
      continue
    }
    if (buffer.includes(0)) continue
    const before = buffer.toString('utf8')
    const after = rename(before)
    if (after === before) continue
    changed.push(file)
    if (!check) writeFileSync(file, after)
  }
  console.log(`${check ? 'would change' : 'changed'} ${changed.length} files`)
  if (check) {
    for (const f of changed) console.log(f)
    process.exit(changed.length ? 1 : 0)
  }
}
