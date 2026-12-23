/** A built site on a port of its own, compressed as Cloudflare does, for the checks that open it in a browser. */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { brotliCompressSync, constants } from 'node:zlib'

const TEXT = new Set(['.html', '.js', '.css', '.json', '.svg', '.xml', '.txt', '.webmanifest'])
/** Cloudflare's own level for an answer it compresses. */
const QUALITY = 4

/** The file `path` is answered with, as the host's static assets find it. */
export const fileOf = (root: string, path: string): string | undefined =>
  [path, `${path}.html`, join(path, 'index.html')]
    .map((name) => join(root, name))
    .find((file) => existsSync(file) && statSync(file).isFile())

/** `root` on a port of its own. */
export function serveSite(root: string) {
  const bodies = new Map<string, Uint8Array<ArrayBuffer>>()
  const server = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    fetch(request) {
      const path = decodeURIComponent(new URL(request.url).pathname)
      const file = fileOf(root, path)
      if (!file) return new Response(null, { status: 404 })
      const compressed = TEXT.has(extname(file))
      let body = bodies.get(file)
      if (!body) {
        const raw = readFileSync(file)
        body = new Uint8Array(
          compressed
            ? brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: QUALITY } })
            : raw,
        )
        bodies.set(file, body)
      }
      return new Response(body, {
        headers: {
          'content-type': Bun.file(file).type,
          'cache-control': 'public, max-age=3600',
          ...(compressed ? { 'content-encoding': 'br' } : {}),
        },
      })
    },
  })
  return { url: server.url.origin, stop: () => server.stop(true) }
}
