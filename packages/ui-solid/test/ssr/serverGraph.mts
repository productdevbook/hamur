/**
 * A second, server-compiled copy of the Solid package inside a client (jsdom or browser) test
 * run, so a test can render a tree with `renderToString` from `@solidjs/web` and hydrate the
 * markup with the client parts in the same process (Svelte's `test/ssr/serverGraph.mts`, BN-176).
 *
 * A module id with the `?bnssr` query is the server copy:
 * - the package's own files (`src`, `test`) are compiled by Solid with `generate: 'ssr'` (the
 *   `.tsx` files; see `solidServerOptions`) and keep the mark on what they import from the
 *   package;
 * - `solid-js`, `solid-js/internal` and `@solidjs/web` resolve to their server builds (the
 *   `node` condition's files), and `@solidjs/signals` to its own copy, so the server runtime
 *   shares no state (owner, scheduler, `sharedConfig`) with the client one;
 * - everything else (`core`, `dom`, `@hamur/ui-utils`, `seroval`, the neutral test layer) is one
 *   module shared by both copies, as it is one module in an app.
 */
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { realpathSync } from 'node:fs'
import type { Plugin } from 'vite'

const DIR = dirname(fileURLToPath(import.meta.url))
const PACKAGE = resolve(DIR, '../..')
const MARK = 'bnssr'

const SOLID = realpathSync(resolve(PACKAGE, 'node_modules/solid-js'))
const WEB = realpathSync(resolve(PACKAGE, 'node_modules/@solidjs/web'))

/** The server builds; `server.dev.js` is the one the `node` + `development` conditions pick. */
const SERVER_ENTRIES: Record<string, string> = {
  'solid-js': resolve(SOLID, 'dist/server.dev.js'),
  'solid-js/internal': resolve(SOLID, 'dist/internal.js'),
  '@solidjs/web': resolve(WEB, 'dist/server.dev.js'),
}

/** Matches a server-copy id; the client Solid plugin must leave these alone. */
export const SERVER_ID = /[?&]bnssr(?:=[^&]*)?(?:&|$)/

const hasMark = (id: string) => SERVER_ID.test(id)
const withoutMark = (id: string) =>
  id.replace(/\?bnssr(?:=[^&]*)?&/, '?').replace(/[?&]bnssr(?:=[^&]*)?(?=&|$)/, '')
const withMark = (id: string) => `${id}${id.includes('?') ? '&' : '?'}${MARK}`
const fileOf = (id: string) => withoutMark(id).replace(/[?#].*$/, '')
const inPackage = (id: string) => id.startsWith(`${PACKAGE}/`) && !id.includes('/node_modules/')
/** Modules of the server copy: the package's files and the Solid runtime. */
const inServerCopy = (id: string) => {
  const file = fileOf(id)
  return (
    inPackage(file) ||
    file.startsWith(`${SOLID}/`) ||
    file.startsWith(`${WEB}/`) ||
    /\/@solidjs\/signals\//.test(file)
  )
}

/** Options for the Solid plugin that compiles the server copy's `.tsx` files. */
export const solidServerOptions = {
  include: [/\/packages\/ui-solid\/(?:src|test)\/.*\.tsx\?(?:.*&)?bnssr/],
  solid: { generate: 'ssr' as const, hydratable: true },
  refresh: false,
}

export function solidServerGraph(): Plugin {
  return {
    name: 'hamur:solid-server-graph',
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
      if (SERVER_ENTRIES[source]) {
        return withMark(SERVER_ENTRIES[source])
      }
      const resolved = await this.resolve(source, withoutMark(importer), {
        ...options,
        skipSelf: true,
      })
      if (resolved && !resolved.external && inServerCopy(resolved.id) && !hasMark(resolved.id)) {
        return { ...resolved, id: withMark(resolved.id) }
      }
      return resolved
    },
  }
}
