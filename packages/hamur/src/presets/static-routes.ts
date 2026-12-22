import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { createRouteRules, type RouteRuleTable } from "../shared/route-rules.ts"
import { answerFile, staticHeaders } from "../shared/static.ts"
import type { Manifest } from "../build/context.ts"
import type { CompressOptions } from "../config/types.ts"
import { chunkClosure } from "../runtime/chunk-closure.ts"
import type { PublicAssets } from "./public-assets.ts"
import type { SocketBinding } from "../server/websocket.ts"
import type { CompressCoding } from "../config/types.ts"
import { COMPRESSIBLE, compressing, compressSync, negotiate } from "./encode.ts"

/** What the bun entry needs to register the shared client files as `Bun.serve` `routes`. */
export interface StaticRoutesOption {
  /** The public directory and the table `public-assets.json` beside the server entry. */
  dir: URL
  table: URL
  /** The shared client files, the ones every page loads, by path below the public directory, in the order they are registered. */
  files: string[]
  baseURL: string
  /** The build assets directory below the public directory, e.g. `_hamur/`. */
  assetsPath: string
  /** `server.staticRoutesMax`: bytes of file content registered in total. */
  max: number
  /** The resolved `server.securityHeaders`, which the handler adds to every answer. */
  securityHeaders: Record<string, string>
  /** The route rule table; a file any rule can match stays on the handler. */
  rules?: RouteRuleTable
  /** `app.caseSensitive`, by which the rules match. */
  caseSensitive: boolean
}

const revalidates = (request: Request) =>
  request.headers.has("if-none-match") || request.headers.has("if-modified-since")

const METHODS = ["POST", "PUT", "DELETE", "PATCH", "OPTIONS"] as const
const SAFE_PATH = /^[A-Za-z0-9._~/-]+$/

type Fallback = (
  request: Request,
  server: Bun.Server<SocketBinding>,
) => Promise<Response | undefined> | Response | undefined
export type StaticRoutes = Record<string, Partial<Record<Bun.Serve.HTTPMethod, Response | Fallback>>>

function readTable(file: URL): PublicAssets["files"] {
  try {
    return (JSON.parse(readFileSync(file, "utf8")) as PublicAssets).files ?? {}
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {}
    throw error
  }
}

/**
 * The shared client files of a build, by path below the public directory: the client entry, then the JS, with the files it imports
 * statically, and the CSS of the app modules, the browser plugins and `app/app`, then the global CSS, each once. A URL outside `publicPath` is left out.
 */
export function sharedClientFiles(manifest: Manifest, assetsPath: string): string[] {
  const publicPath = manifest.publicPath ?? ""
  const urls = [manifest.entry]
  for (const group of [manifest.app, manifest.plugins, manifest.root])
    if (group) urls.push(...chunkClosure(manifest, group.js), ...group.css)
  urls.push(...manifest.css)
  const files = new Set<string>()
  for (const url of urls)
    if (url && url.startsWith(publicPath)) files.add(`${assetsPath}${url.slice(publicPath.length)}`)
  return [...files]
}

/**
 * A prebuilt `Response` per shared client file, as the handler's static step would answer a `GET`, up to `max` bytes in total in
 * the order of `files`; every other file stays on the handler. A file outside the assets directory or the table, a file with
 * precompressed variants, an audio or video file, a file a route rule can match, a file whose size is not the table's and a path
 * Bun would read as a pattern stay on the handler too, as does every method but `GET` and `HEAD`. With `compress`, a file the
 * handler would compress is compressed once per coding, on first use, and answered from memory; a `Range`, a revalidation and `HEAD` take the handler's own path over the file in memory.
 */
export function staticRoutes(
  option: StaticRoutesOption,
  fallback: Fallback,
  compress?: false | CompressOptions,
): StaticRoutes {
  const routes: StaticRoutes = {}
  if (option.max <= 0 || !option.files.length) return routes
  const rules =
    option.rules && Object.keys(option.rules).length ? createRouteRules(option.rules, option.caseSensitive) : undefined
  const dir = fileURLToPath(option.dir)
  const prefix = option.baseURL.endsWith("/") ? option.baseURL : `${option.baseURL}/`
  const table = readTable(option.table)
  let total = 0
  for (const path of option.files) {
    const asset = Object.hasOwn(table, path) ? table[path] : undefined
    if (
      !asset ||
      Object.hasOwn(routes, `${prefix}${path}`) ||
      !path.startsWith(option.assetsPath) ||
      asset.encodings?.length ||
      !SAFE_PATH.test(path) ||
      total + asset.size > option.max
    )
      continue
    if (
      rules &&
      (["GET", "HEAD"].some((method) => Object.keys(rules.match(`/${path}`, { method }).rule).length > 0) ||
        rules.variants(`/${path}`).some((rule) => Object.keys(rule).length > 0))
    )
      continue
    let bytes: Uint8Array<ArrayBuffer>
    try {
      bytes = new Uint8Array(readFileSync(dir + path))
    } catch {
      continue
    }
    if (bytes.length !== asset.size) continue
    const headers = staticHeaders(
      path,
      { size: asset.size, mtimeMs: 0, etag: asset.etag, open: () => "" },
      option.assetsPath,
    )
    // a static route answers a Range request with the whole file; audio and video are fetched by range
    if (/^(audio|video)\//.test(headers.get("content-type") ?? "")) continue
    total += asset.size
    headers.set("accept-ranges", "bytes")
    headers.set("content-length", String(asset.size))
    for (const [name, value] of Object.entries(option.securityHeaders)) if (!headers.has(name)) headers.set(name, value)
    const response = new Response(bytes, { headers })
    const compressed =
      compress && asset.size >= compress.threshold && COMPRESSIBLE.test(headers.get("content-type") ?? "")
    let answer: Response | Fallback = response
    if (compress && compressed) {
      const slow = compressing(
        {
          fetch: (request) =>
            answerFile(request, { size: asset.size, mtimeMs: 0, open: () => bytes }, new Headers(headers)),
        },
        compress,
      )
      const variants = new Map<CompressCoding, { body: Uint8Array; headers: Headers }>()
      answer = (request) => {
        const coding =
          request.method === "GET" && !request.headers.has("range") && !revalidates(request)
            ? negotiate(request.headers.get("accept-encoding"), compress.encodings)
            : undefined
        if (coding === undefined) return slow.fetch(request)
        let variant = variants.get(coding)
        if (!variant) {
          const body = compressSync(bytes, coding)
          const sent = new Headers(headers)
          sent.set("vary", "Accept-Encoding")
          sent.set("content-encoding", coding)
          sent.set("content-length", String(body.byteLength))
          sent.delete("accept-ranges")
          sent.set("etag", `${asset.etag.slice(0, -1)}-${coding}"`)
          variants.set(coding, (variant = { body, headers: sent }))
        }
        return new Response(variant.body as BodyInit, { headers: variant.headers })
      }
    }
    const methods: Partial<Record<Bun.Serve.HTTPMethod, Response | Fallback>> = { GET: answer, HEAD: answer }
    for (const method of METHODS) methods[method] = fallback
    routes[`${prefix}${path}`] = methods
  }
  return routes
}
