import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { createRouteRules, type RouteRuleTable } from "../shared/route-rules.ts"
import { staticHeaders } from "../shared/static.ts"
import type { PublicAssets } from "./public-assets.ts"
import type { SocketBinding } from "../server/websocket.ts"

/** What the bun entry needs to register the hashed build assets as `Bun.serve` `routes`. */
export interface StaticRoutesOption {
  /** The public directory and the table `public-assets.json` beside the server entry. */
  dir: URL
  table: URL
  baseURL: string
  /** The build assets directory below the public directory, e.g. `_hamur/`. */
  assetsPath: string
  /** `server.staticRoutesMax`: bytes of file content registered in total. */
  max: number
  /** The resolved `server.securityHeaders`, which the handler adds to every answer. */
  securityHeaders: Record<string, string>
  /** The route rule table; a file any rule can match stays on the handler. */
  rules?: RouteRuleTable
}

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
 * A prebuilt `Response` per hashed file below the assets directory, as the handler's static step would answer a `GET`, up to
 * `max` bytes in total in the table's order. A file with precompressed variants, an audio or video file, a file a route rule can match, a file whose size is
 * not the table's and a path Bun would read as a pattern stay on the handler, as does every method but `GET` and `HEAD`.
 */
export function staticRoutes(option: StaticRoutesOption, fallback: Fallback): StaticRoutes {
  const routes: StaticRoutes = {}
  if (option.max <= 0) return routes
  const rules = option.rules && Object.keys(option.rules).length ? createRouteRules(option.rules) : undefined
  const dir = fileURLToPath(option.dir)
  const prefix = option.baseURL.endsWith("/") ? option.baseURL : `${option.baseURL}/`
  let total = 0
  for (const [path, asset] of Object.entries(readTable(option.table))) {
    if (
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
    const methods: Partial<Record<Bun.Serve.HTTPMethod, Response | Fallback>> = { GET: response, HEAD: response }
    for (const method of METHODS) methods[method] = fallback
    routes[`${prefix}${path}`] = methods
  }
  return routes
}
