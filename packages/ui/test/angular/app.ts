/**
 * Lays the emitted Angular items out as `npx shadcn add` places them (`@ui/` →
 * `src/components/ui/`, `@lib/` → `src/lib/`) under `dist/app/angular`, with the strict `tsconfig`
 * of a new Angular CLI app plus shadcn's `@/*` path, and type-checks them with `ngc`. The
 * `ui-angular` project aliases `@/` to that app's `src`. Angular apps come from the Angular CLI,
 * not Vite, so this is not `test/app.ts`'s `writeApp`.
 */
import { spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { registry } from '../../registry.ts'
import { angularConsumers } from '../../scripts/angular-consumers.ts'
import { buildRegistry } from '../../scripts/build-registry.ts'
import { appDir } from '../app.ts'

function placed(target: string) {
  return join('src', target.replace(/^@ui\//, 'components/ui/').replace(/^@lib\//, 'lib/'))
}

// `ng new` (Angular CLI 22): `tsconfig.json`, with shadcn's `@/*` path.
const tsconfig = {
  compilerOptions: {
    strict: true,
    noImplicitOverride: true,
    noPropertyAccessFromIndexSignature: true,
    noImplicitReturns: true,
    noFallthroughCasesInSwitch: true,
    skipLibCheck: true,
    isolatedModules: true,
    experimentalDecorators: true,
    importHelpers: false,
    target: 'ES2022',
    module: 'preserve',
    noEmit: true,
    paths: { '@/*': ['./src/*'] },
  },
  angularCompilerOptions: {
    enableI18nLegacyMessageIdFormat: false,
    strictInjectionParameters: true,
    strictInputAccessModifiers: true,
    strictTemplates: true,
  },
  include: ['src/**/*.ts'],
}

/**
 * Writes `names` and their registry dependencies, plus the `angularConsumers` of those items; returns the
 * items' written paths, app-relative. A file whose bytes are already there is left alone and a
 * file no item has is removed, so a process that resolves the ui-angular config while another
 * runs its tests never sees the app half written (test/angular/emitted-app.ts).
 */
export function writeAngularApp(names: string[]) {
  const items = buildRegistry().items.angular!
  const dir = appDir('angular')
  const files = new Map<string, string>()
  const seen = new Set<string>()
  const add = (name: string) => {
    if (seen.has(name)) return
    seen.add(name)
    const item = items[name]
    for (const url of item.registryDependencies ?? []) {
      add(
        url
          .split('/')
          .pop()!
          .replace(/\.json$/, ''),
      )
    }
    for (const file of item.files ?? []) files.set(placed(file.target), file.content)
  }
  names.forEach(add)
  const written = [...files.keys()]
  for (const name of seen) {
    for (const [path, source] of Object.entries(angularConsumers[name] ?? {}))
      files.set(path, source)
  }
  files.set('tsconfig.json', `${JSON.stringify(tsconfig, null, 2)}\n`)
  if (existsSync(dir)) {
    for (const path of readdirSync(dir, { recursive: true, encoding: 'utf8' })) {
      if (!files.has(path) && statSync(join(dir, path)).isFile()) rmSync(join(dir, path))
    }
  }
  for (const [path, content] of files) {
    const target = join(dir, path)
    if (existsSync(target) && readFileSync(target, 'utf8') === content) continue
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, content)
  }
  return written
}

/**
 * `ngc`'s compilation, run with every phase's diagnostics gathered: prints them as JSON. `ngc`'s
 * own gathering stops at the first phase with an error, and `@hamur/ui-angular` resolves to
 * its sources here, which the app's flags were never meant for (`process`, index-signature
 * access), so the TypeScript phase always had errors and Angular's own diagnostics (template type
 * checks, NG3004 for a part the file does not export) never ran.
 */
const compile = `
import { performCompilation, readConfiguration } from '@angular/compiler-cli'
const config = readConfiguration('tsconfig.json')
const { diagnostics } = performCompilation({
  rootNames: config.rootNames,
  options: config.options,
  emitFlags: config.emitFlags,
  gatherDiagnostics: (program) => [
    ...program.getTsOptionDiagnostics(),
    ...program.getNgOptionDiagnostics(),
    ...program.getTsSyntacticDiagnostics(),
    ...program.getTsSemanticDiagnostics(),
    ...program.getNgStructuralDiagnostics(),
    ...program.getNgSemanticDiagnostics(),
  ],
})
const text = (message) =>
  typeof message === 'string' ? message : [message.messageText, ...(message.next ?? []).map(text)].join(' ')
console.log(JSON.stringify(diagnostics.filter((d) => d.category === 1).map((d) => {
  const at = d.file && d.start !== undefined ? d.file.getLineAndCharacterOfPosition(d.start) : null
  const code = String(d.code).startsWith('-99') ? 'NG' + String(d.code).slice(3) : 'TS' + d.code
  return { file: d.file?.fileName ?? '', line: (at?.line ?? 0) + 1, col: (at?.character ?? 0) + 1, code, message: text(d.messageText) }
})))
`

/**
 * `ngc` errors in the app's own files, TypeScript's and Angular's (`compile`), as `path:line:col -
 * error <code>: <message>`; an error of no file (the tsconfig's) is kept. `@hamur/ui-angular`
 * resolves to its sources here, which the app's flags were never meant for, so errors there are
 * left out.
 */
export function angularTypeErrors(): string[] {
  const dir = appDir('angular')
  const result = spawnSync('node', ['--input-type=module', '-e', compile], {
    cwd: dir,
    encoding: 'utf8',
  })
  const line = result.stdout.trim().split('\n').pop() ?? ''
  if (result.status !== 0 || !line.startsWith('[')) {
    throw new Error(`ngc did not run:\n${result.stdout}${result.stderr}`)
  }
  const errors: { file: string; line: number; col: number; code: string; message: string }[] =
    JSON.parse(line)
  return errors
    .filter((error) => !error.file || !relative(dir, resolve(dir, error.file)).startsWith('..'))
    .map(
      (error) =>
        `${relative(dir, error.file)}:${error.line}:${error.col} - error ${error.code}: ${error.message}`,
    )
}

/** Every Angular `registry:ui` item: Button, Dialog and groups 1, 2a, 2b, 2c, 2d and 2e. */
export function angularUiItems() {
  return registry
    .filter((entry) => entry.type === 'registry:ui' && entry.ready.includes('angular'))
    .map((entry) => entry.name)
}
