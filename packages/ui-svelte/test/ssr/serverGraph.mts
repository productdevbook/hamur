/**
 * A second, server-compiled copy of the Svelte package inside a client (jsdom or browser) test
 * run, so a test can render a tree with `render` from `svelte/server` and hydrate the markup with
 * the client components in the same process.
 *
 * A module id with the `?bnssr` query is the server copy: `.svelte` files and `.svelte.ts` modules
 * are compiled with `generate: 'server'`, `svelte` resolves to its server entry and `esm-env`'s
 * `BROWSER` is false. Imports from a server module stay in the server copy while they are files of
 * `packages/ui-svelte` or Svelte files; everything else (`core`, `dom`, `@hamur/ui-utils`, the neutral test layer) is
 * one module shared by both copies, as it is one module in an app.
 *
 * Every compiled component (both copies) also gets its absolute file name under
 * `Symbol.for('hamur/file')`, which is how the neutral layer finds the server component of
 * a client component that a test file imported.
 */
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compile, compileModule } from 'svelte/compiler'
import type { Plugin } from 'vite'

const DIR = dirname(fileURLToPath(import.meta.url))
const PACKAGE = resolve(DIR, '../..')
const SVELTE = resolve(PACKAGE, 'node_modules/svelte')
const MARK = 'bnssr'
const ESM_ENV = '\0bnssr-esm-env'

/** Matches a server-copy id; vite-plugin-svelte must leave these to this plugin. */
export const SERVER_ID = /[?&]bnssr=?(?:&|$)/

const hasMark = (id: string) => SERVER_ID.test(id)
const withoutMark = (id: string) => id.replace(/\?bnssr=?&/, '?').replace(/[?&]bnssr=?(?=&|$)/, '')
const withMark = (id: string) => `${id}${id.includes('?') ? '&' : '?'}${MARK}`
const fileOf = (id: string) => withoutMark(id).replace(/[?#].*$/, '')
const inPackage = (id: string) => id.startsWith(`${PACKAGE}/`) && !id.includes('/node_modules/')
/** Modules of the server copy: the package's files, and Svelte files anywhere (an app's examples). */
const inServerCopy = (id: string) =>
  inPackage(id) || (!id.includes('/node_modules/') && /\.svelte(?:\.[jt]s)?$/.test(fileOf(id)))

// `svelte` entries whose `default` (server) and `browser` files differ, and the server runtime,
// which must be the one `svelte/server` (served from source) renders with, not a pre-bundled copy.
const SERVER_ENTRIES: Record<string, string> = {
  svelte: 'src/index-server.js',
  'svelte/internal/server': 'src/internal/server/index.js',
  'svelte/reactivity': 'src/reactivity/index-server.js',
  'svelte/store': 'src/store/index-server.js',
  'svelte/legacy': 'src/legacy/legacy-server.js',
}

const FILE_KEY = "Symbol.for('hamur/file')"
const REGISTRY = "(globalThis[Symbol.for('hamur/ssr')] ??= new Map())"

function tagComponent(code: string, file: string, server: boolean) {
  const name = /export default (?:function\s+)?([A-Za-z_$][\w$]*)/.exec(code)?.[1]
  if (!name) {
    return code
  }
  const path = JSON.stringify(file)
  return `${code}\n${name}[${FILE_KEY}] = ${path};${server ? `\n${REGISTRY}.set(${path}, ${name});` : ''}\n`
}

export function svelteServerGraph(): Plugin[] {
  return [
    {
      name: 'hamur:svelte-server-graph',
      enforce: 'pre',
      async resolveId(source, importer, options) {
        if (hasMark(source)) {
          const resolved = await this.resolve(withoutMark(source), importer, {
            ...options,
            skipSelf: true,
          })
          return resolved && inServerCopy(resolved.id) ? withMark(resolved.id) : resolved
        }
        if (!importer || !hasMark(importer)) {
          return null
        }
        if (source === 'esm-env') {
          return ESM_ENV
        }
        if (SERVER_ENTRIES[source]) {
          return resolve(SVELTE, SERVER_ENTRIES[source])
        }
        const resolved = await this.resolve(source, withoutMark(importer), {
          ...options,
          skipSelf: true,
        })
        if (resolved && !resolved.external && inServerCopy(resolved.id) && !hasMark(resolved.id)) {
          return withMark(resolved.id)
        }
        return resolved
      },
      load(id) {
        if (id === ESM_ENV) {
          return 'export const BROWSER = false\nexport const DEV = true\nexport const NODE = true\n'
        }
        return null
      },
      transform(code, id) {
        if (!hasMark(id) || !fileOf(id).endsWith('.svelte')) {
          return null
        }
        const file = fileOf(id)
        const { js } = compile(code, { generate: 'server', dev: true, filename: file })
        return { code: tagComponent(js.code, file, true), map: js.map }
      },
    },
    {
      // `.svelte.ts` modules: after Vite has stripped the types.
      name: 'hamur:svelte-server-graph-modules',
      enforce: 'post',
      transform(code, id) {
        if (!hasMark(id)) {
          if (!id.includes('?') && id.endsWith('.svelte') && inPackage(id)) {
            return { code: tagComponent(code, id, false), map: null }
          }
          return null
        }
        const file = fileOf(id)
        if (!/\.svelte\.[jt]s$/.test(file)) {
          return null
        }
        const { js } = compileModule(code, { generate: 'server', dev: true, filename: file })
        return { code: js.code, map: js.map }
      },
    },
  ]
}

/** vite-plugin-svelte options that leave the server copy to `svelteServerGraph`. */
export const svelteClientOptions = {
  exclude: [SERVER_ID],
  experimental: { compileModule: { exclude: [SERVER_ID] } },
}
