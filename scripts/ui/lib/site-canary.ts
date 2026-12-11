/**
 * Canary targets for the site checks (BN-272): one per bug class the checks caught on 2026-11-04.
 * Each target breaks one file the way the bug did, runs the check that has to see it, and is
 * `caught` when that check fails with the message named in `expect`. `scripts/ui/canary.ts --site`
 * runs them; the file is restored afterwards.
 */
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '../../..')

export interface SiteTarget {
  file: string
  /** The broken file text, or null when the original has no place for the break. */
  patch: (original: string) => string | null
  /** What a site run does: the docs-site build, the docs site built and served, or the showcase built and served. */
  kind: 'build' | 'docs' | 'showcase'
  /** `before`: the build sees the break. `after`: the break goes in after a clean build. */
  patchAt?: 'before' | 'after'
  /** The check's arguments after `scripts/ui/showcase-check.ts`. */
  args: string[]
  expect: RegExp
  why: string
}

export const SITE_TARGETS: Record<string, SiteTarget> = {
  'build-failure': {
    file: 'apps/ui/app/pages/index.tsx',
    patch: (original) => `const canary: number = ;\n${original}`,
    kind: 'build',
    patchAt: 'before',
    args: [],
    expect: /error|failed|unexpected/i,
    why: 'a source file the docs site cannot compile fails `hamur build` (test-all --only docs-site)',
  },
  'overflow-390': {
    file: 'apps/ui/app/shell.css',
    patch: (original) => `${original}\n.ds main#main { min-width: 900px; }\n`,
    kind: 'docs',
    patchAt: 'before',
    args: ['--docs', '--only', 'brand'],
    expect: /scrolls sideways by \d+px/,
    why: 'a page wider than 390 is caught by `shellProblems` in the docs check at 390 light',
  },
  'solid-dev-error': {
    file: 'apps/ui-examples/app/islands/solid/Switch.tsx',
    patch: (original) =>
      original.replace(
        /export default function SwitchExample\(\) \{\n/,
        (head) => `${head}  console.error('Solid dev: computations created outside a root')\n`,
      ),
    kind: 'showcase',
    args: ['--only', 'Switch', '--frameworks', 'solid'],
    expect: /console errors[^:]*: .*Solid dev/,
    why: 'a Solid example that logs fails the examples check, which loads its page of the built showcase',
  },
  'test-count': {
    file: 'scripts/ui/reports/tests-by-component.json',
    patch: (original) => {
      const data = JSON.parse(original)
      const suites = data.components?.switch
      if (!suites) return null
      for (const suite of Object.values(suites) as { passed: number }[]) suite.passed += 1
      return JSON.stringify(data, null, 2)
    },
    kind: 'docs',
    patchAt: 'after',
    args: ['--docs', '--only', 'switch'],
    expect: /tests \w+ shows \d+, report \d+/,
    why: 'a status card that disagrees with `scripts/ui/reports/tests-by-component.json` fails the docs page check',
  },
}

/** What is wrong with the targets, without running a check: a missing file or a patch that does not apply. */
export function checkSiteTargets(): string[] {
  const problems: string[] = []
  for (const [id, target] of Object.entries(SITE_TARGETS)) {
    const path = join(ROOT, target.file)
    if (!existsSync(path)) {
      problems.push(`site/${id}: ${target.file} does not exist`)
      continue
    }
    const original = readFileSync(path, 'utf8')
    const patched = target.patch(original)
    if (patched === null || patched === original)
      problems.push(`site/${id}: the patch does not change ${target.file}`)
  }
  return problems
}
