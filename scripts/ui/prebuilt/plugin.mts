import { createReadStream, existsSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import type { Plugin } from 'vitest/config'

export const BASE = '/__prebuilt/'
/** Starts every module this plugin returns, so a compiler plugin can leave it as it is. */
export const MARK = '/* prebuilt */ '

export interface Manifest {
  /** Every test file of the project, the ones left to the dev server too. */
  files: string[]
  entries: Record<string, string>
  setup: Record<string, string>
}

const TYPES: Record<string, string> = {
  '.js': 'text/javascript',
  '.png': 'image/png',
  '.css': 'text/css',
}
const withoutQuery = (id: string) => id.split('?')[0]

/** Serves the test files of a Chromium run from the bundle `build.mts` wrote to `dir`. */
export function prebuilt(dir = process.env.UI_PREBUILT): Plugin[] {
  if (!dir) return []
  const read = <T,>(name: string): T => JSON.parse(readFileSync(join(dir, name), 'utf8'))
  const manifest = read<Manifest>('manifest.json')
  const compiled = read<Record<string, string>>('compiled.json')
  const bundled = JSON.stringify(Object.keys(manifest.entries))
  return [
    {
      name: 'ui-prebuilt',
      enforce: 'pre',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const url = req.url ?? ''
          if (!url.startsWith(BASE)) {
            next()
            return
          }
          const file = join(dir, withoutQuery(url).slice(BASE.length))
          if (!existsSync(file)) {
            res.statusCode = 404
            res.end()
            return
          }
          res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream')
          res.setHeader('Cache-Control', 'public,max-age=31536000,immutable')
          createReadStream(file).pipe(res)
        })
      },
      load(id) {
        const file = withoutQuery(id)
        const entry = manifest.entries[file]
        if (entry)
          return {
            code: `${MARK}const url = ${JSON.stringify(BASE + entry)}\nawait import(/* @vite-ignore */ url)`,
            map: null,
          }
        const setup = manifest.setup[file]
        // A file left to the dev server needs the setup of the dev server's modules, not the bundle's.
        if (setup && !id.includes('?original'))
          return {
            code: `${MARK}const bundled = new Set(${bundled})
const url = ${JSON.stringify(BASE + setup)}
if (bundled.has(new URL(location.href).searchParams.get('iframeId'))) await import(/* @vite-ignore */ url)
else await import(${JSON.stringify(`${file}?original`)})`,
            map: null,
          }
        const code = compiled[file]
        return code === undefined ? undefined : { code: MARK + code, map: null }
      },
    },
  ]
}
