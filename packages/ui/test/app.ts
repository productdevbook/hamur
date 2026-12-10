/**
 * Lays emitted registry items out the way `npx shadcn add` places them in a blank Vite app
 * (shadcn's default aliases: `@/components/ui`, `@/lib/utils`), under `dist/app/<fw>`, with the
 * strict `tsconfig` of Vite's templates. The `ui-react`, `ui-vue` and `ui-svelte` projects alias
 * `@/` to that app's `src`, so a test imports the emitted files by the paths an app uses.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import ts from 'typescript'
import type { Framework } from '../registry.ts'
import { buildRegistry, ROOT } from '../scripts/build-registry.ts'

export function appDir(fw: Framework) {
  return join(ROOT, 'dist/app', fw)
}

/** `@ui/button/index.ts` → `src/components/ui/button/index.ts`. */
function placed(target: string) {
  return join(
    'src',
    target
      .replace(/^@ui\//, 'components/ui/')
      .replace(/^@components\//, 'components/')
      .replace(/^@lib\//, 'lib/')
      .replace(/^@hooks\//, 'hooks/'),
  )
}

// Vite's `react-ts` and `vue-ts` templates' `tsconfig.app.json`, with shadcn's `@/*` path.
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
}

const jsx: Record<string, object> = {
  react: { jsx: 'react-jsx' },
  vue: { jsx: 'preserve', jsxImportSource: 'vue' },
  // Vite's `solid-ts` template, with Solid 2's JSX types from `@solidjs/web`.
  solid: { jsx: 'preserve', jsxImportSource: '@solidjs/web' },
}

/** Writes `names` and their registry dependencies; returns the written paths, app-relative. */
export function writeApp(fw: Framework, names: string[]) {
  const items = buildRegistry().items[fw]!
  const dir = appDir(fw)
  rmSync(dir, { recursive: true, force: true })
  const written: string[] = []
  const seen = new Set<string>()
  const add = (name: string) => {
    if (seen.has(name)) return
    seen.add(name)
    const item = items[name]
    for (const url of item.registryDependencies ?? [])
      add(
        url
          .split('/')
          .pop()!
          .replace(/\.json$/, ''),
      )
    for (const file of item.files ?? []) {
      const path = placed(file.target)
      mkdirSync(dirname(join(dir, path)), { recursive: true })
      writeFileSync(join(dir, path), file.content)
      written.push(path)
    }
  }
  names.forEach(add)
  const include = fw === 'vue' || fw === 'svelte' ? ['src/**/*.ts', `src/**/*.${fw}`] : ['src']
  writeFileSync(
    join(dir, 'tsconfig.json'),
    `${JSON.stringify({ compilerOptions: { ...compilerOptions, ...jsx[fw] }, include }, null, 2)}\n`,
  )
  return written
}

/**
 * Type errors in the app's own files, as `<path>(<line>,<col>): <message>`. The packages behind
 * `@hamur/ui-<fw>` resolve to their sources, which the app's flags (`noUnusedLocals`) were
 * never meant for, so errors there are left out.
 */
export function typeErrors(fw: Framework): string[] {
  const dir = appDir(fw)
  if (fw === 'svelte') {
    // `svelte-check --output machine`: `<time> ERROR "<path>" <line>:<col> "<message>"`.
    const result = spawnSync(
      join(ROOT, 'node_modules/.bin/svelte-check'),
      ['--tsconfig', './tsconfig.json', '--output', 'machine', '--threshold', 'error'],
      { cwd: dir, encoding: 'utf8' },
    )
    const output = `${result.stdout}${result.stderr}`
    if (!/^\d+ COMPLETED /m.test(output)) throw new Error(`svelte-check did not run:\n${output}`)
    return output
      .split('\n')
      .map((line) => /^\d+ ERROR "([^"]+)" (\d+:\d+) (.*)$/.exec(line))
      .filter((match) => match !== null)
      .filter((match) => !relative(dir, resolve(dir, match[1])).startsWith('..'))
      .map((match) => `${match[1]}(${match[2]}): ${match[3]}`)
  }
  if (fw === 'vue') {
    const result = spawnSync(
      join(ROOT, 'node_modules/.bin/vue-tsc'),
      ['--noEmit', '--pretty', 'false', '-p', 'tsconfig.json'],
      { cwd: dir, encoding: 'utf8' },
    )
    return `${result.stdout}${result.stderr}`
      .split('\n')
      .filter((line) => /error TS\d+/.test(line))
      .filter((line) => !relative(dir, resolve(dir, line.split('(')[0])).startsWith('..'))
  }
  const config = ts.getParsedCommandLineOfConfigFile(
    join(dir, 'tsconfig.json'),
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: (d) => {
        throw new Error(ts.flattenDiagnosticMessageText(d.messageText, '\n'))
      },
    },
  )!
  const program = ts.createProgram(config.fileNames, config.options)
  return ts
    .getPreEmitDiagnostics(program)
    .filter((d) => d.file && !relative(dir, d.file.fileName).startsWith('..'))
    .map((d) => {
      const { line, character } = d.file!.getLineAndCharacterOfPosition(d.start ?? 0)
      const message = ts.flattenDiagnosticMessageText(d.messageText, ' ')
      return `${relative(dir, d.file!.fileName)}(${line + 1},${character + 1}): ${message}`
    })
}
