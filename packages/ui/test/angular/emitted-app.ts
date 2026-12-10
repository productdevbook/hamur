import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import type { VitestPluginContext } from 'vitest/node'
import { appDir } from '../app.ts'
import { angularUiItems, writeAngularApp } from './app.ts'

const escape = (text: string) => text.replace(/[\\^$.|?+()[\]{}]/g, '\\$&')

/**
 * Whether the command line runs project `name`. Vitest resolves every project's config even under
 * `--project ui-react`, and writing the app takes about 0.3 s, so a run that names other projects
 * skips it. Without `--project`, or with a pattern this does not read (`!name`), the project counts
 * as run.
 */
function selected(name: string) {
  const patterns = process.argv.flatMap((arg, i, argv) => {
    if (arg === '--project') return [argv[i + 1] ?? '']
    return arg.startsWith('--project=') ? [arg.slice('--project='.length)] : []
  })
  if (patterns.length === 0 || patterns.some((pattern) => pattern.startsWith('!'))) return true
  return patterns.some((pattern) =>
    new RegExp(`^${pattern.split('*').map(escape).join('.*')}$`).test(name),
  )
}

/**
 * Writes the emitted Angular app (`dist/app/angular`) before the Angular plugin compiles it, and
 * keys Vitest's module cache for its files by the whole app.
 *
 * The Angular plugin compiles its whole program in `buildStart`, which runs before `globalSetup`,
 * and its `transform` hands back that compilation, not the code it is given. Written from a global
 * setup, a changed item was compiled from the app the previous run left on disk, and Vitest stored
 * that output under the new file's key (the module's own bytes), so every later run read the stale
 * output until the cache was cleared. `configResolved` runs before `buildStart`, so the program and
 * the key read the same files. A module's output can also depend on other files of the program
 * (host directives, import elision), so an emitted file's key takes the hash of the whole app.
 */
export function emittedAngularApp(): Plugin & {
  configureVitest: (context: VitestPluginContext) => void
} {
  const dir = appDir('angular')
  let digest = ''
  return {
    name: 'ui-angular:emitted-app',
    enforce: 'pre',
    configResolved() {
      if (!selected('ui-angular')) return
      const hash = createHash('sha1')
      for (const path of writeAngularApp(angularUiItems()).toSorted()) {
        hash.update(path).update(readFileSync(join(dir, path)))
      }
      digest = hash.digest('hex')
    },
    configureVitest({ defineCacheKeyGenerator }) {
      defineCacheKeyGenerator(({ id }) => (id.startsWith(`${dir}/`) ? digest : undefined))
    },
  }
}
