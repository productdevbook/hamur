/**
 * A blank Vite vue-ts app of its own for one group 3 item (BN-325 to BN-327): the emitted item and
 * its registry dependencies, placed as `npx shadcn add` places them, beside the app's own example
 * files, type-checked with `vue-tsc`. registry-app.test.ts checks the item files themselves in
 * `dist/app/vue`; this app adds a docs-style example of the item, in its own folder
 * (`dist/app/vue-<name>`) so it does not race that test.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import type { RegistryEntry } from '../../registry.ts'
import { buildRegistry, ROOT } from '../../scripts/build-registry.ts'

// Vite's `vue-ts` template's `tsconfig.app.json`, with shadcn's `@/*` path (test/app.ts).
const compilerOptions = {
  target: 'ES2022',
  lib: ['ES2022', 'DOM', 'DOM.Iterable'],
  module: 'ESNext',
  types: [],
  skipLibCheck: true,
  moduleResolution: 'bundler',
  allowImportingTsExtensions: true,
  verbatimModuleSyntax: true,
  moduleDetection: 'force',
  noEmit: true,
  strict: true,
  noUnusedLocals: true,
  noUnusedParameters: true,
  erasableSyntaxOnly: true,
  noFallthroughCasesInSwitch: true,
  noUncheckedSideEffectImports: true,
  paths: { '@/*': ['./src/*'] },
  jsx: 'preserve',
  jsxImportSource: 'vue',
}

export function itemAppDir(name: string) {
  return join(ROOT, `dist/app/vue-${name}`)
}

function placed(target: string) {
  return join('src', target.replace(/^@ui\//, 'components/ui/').replace(/^@lib\//, 'lib/'))
}

/**
 * Writes the Vue item `name` with its registry dependencies and `example` (app-relative path to
 * content); returns the item files written, app-relative.
 */
export function writeItemApp(
  entries: RegistryEntry[],
  name: string,
  example: Record<string, string>,
): string[] {
  const items = buildRegistry({ entries }).items.vue!
  const dir = itemAppDir(name)
  rmSync(dir, { recursive: true, force: true })
  const written: string[] = []
  const seen = new Set<string>()
  const add = (item: string) => {
    if (seen.has(item)) return
    seen.add(item)
    for (const url of items[item].registryDependencies ?? []) {
      add(url.slice(url.lastIndexOf('/') + 1).replace(/\.json$/, ''))
    }
    for (const file of items[item].files ?? []) {
      const path = placed(file.target)
      mkdirSync(dirname(join(dir, path)), { recursive: true })
      writeFileSync(join(dir, path), file.content)
      written.push(path)
    }
  }
  add(name)
  for (const [path, content] of Object.entries(example)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true })
    writeFileSync(join(dir, path), content)
  }
  writeFileSync(
    join(dir, 'tsconfig.json'),
    `${JSON.stringify({ compilerOptions, include: ['src/**/*.ts', 'src/**/*.vue'] }, null, 2)}\n`,
  )
  return written
}

/** `vue-tsc` errors in the app's own files (test/app.ts's `typeErrors('vue')`, for this folder). */
export function itemAppTypeErrors(name: string): string[] {
  const dir = itemAppDir(name)
  const result = spawnSync(
    join(ROOT, 'node_modules/.bin/vue-tsc'),
    ['--noEmit', '--pretty', 'false', '-p', 'tsconfig.json'],
    { cwd: dir, encoding: 'utf8' },
  )
  const output = `${result.stdout}${result.stderr}`
  if (result.status !== 0 && !/error TS\d+/.test(output)) {
    throw new Error(`vue-tsc did not run:\n${output}`)
  }
  return output
    .split('\n')
    .filter((line) => /error TS\d+/.test(line))
    .filter((line) => !relative(dir, resolve(dir, line.split('(')[0])).startsWith('..'))
}

/** The npm packages the emitted files of an item import, other than Vue. */
export function importedPackages(contents: string[]) {
  return new Set(
    contents.flatMap((content) =>
      [...content.matchAll(/from '([^.@][^']*|@[^/']+\/[^/']+)[^']*'/g)].map((match) => match[1]),
    ),
  )
}
