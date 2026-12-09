/**
 * Content hashes of what a parity run depends on: one scenario's own source text, a set of source
 * folders, a list of files.
 */
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { relative, resolve } from 'node:path'

export const ROOT = resolve(import.meta.dirname, '../../..')

export function sha(...parts: (string | Uint8Array)[]) {
  const hasher = createHash('sha256')
  for (const part of parts) {
    hasher.update(part)
    hasher.update('\0')
  }
  return hasher.digest('hex')
}

/** Tests, stories and type tests do not change what a page renders. */
export const isTestFile = (path: string) =>
  /(^|\/)(test|tests|__tests__)\//.test(path.replace(/^tests\/ui-upstream\/react\//, '')) ||
  /\.(test|spec|spectest)\.[cm]?[jt]sx?$/.test(path)

export function listFiles(dir: string): string[] {
  if (!existsSync(dir)) return []
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = resolve(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules') out.push(...listFiles(path))
    } else if (entry.isFile()) {
      out.push(path)
    }
  }
  // `toSorted` is not in the scripts' ES2021 lib, and `out` is local.
  // oxlint-disable-next-line unicorn/no-array-sort
  return out.sort()
}

/** Hash of the files' paths (relative to the root) and contents; a missing file counts too. */
export function hashFiles(files: string[]) {
  const parts: (string | Uint8Array)[] = []
  for (const file of files) {
    parts.push(relative(ROOT, file))
    parts.push(existsSync(file) && statSync(file).isFile() ? readFileSync(file) : '(missing)')
  }
  return sha(...parts)
}

/** The UI packages use the TypeScript 6 API (`scripts/ui/package.json`); the root's `typescript` is the repository's TypeScript 7, which a tool that imports `typescript` without declaring it would load. */
export const withTypescript6 = (options = process.env.NODE_OPTIONS ?? '') =>
  options.includes('typescript6.mjs')
    ? options
    : `${options} --import ${resolve(import.meta.dirname, 'typescript6.mjs')}`.trim()
