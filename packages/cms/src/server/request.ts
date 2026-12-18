import type { Database } from "@hamur/db"
import { useSiteConfig, type HamurEvent } from "hamur/server"
import { isPrerender, unownedRequestHost } from "hamur/server/internal"
import { isSuspended } from "./tenants.ts"

export const SUSPENDED = "This site is suspended."
export const UNOWNED = "No site answers at this address."

const REDIRECT_STATUSES: ReadonlySet<number> = new Set([301, 302, 307, 308])

export interface GateOptions {
  /** `app.baseURL`. */
  baseURL: string
  /** The admin's path below `app.baseURL`, which a suspended site keeps. */
  adminPath: string
  /** `hamur dev`, whose host is the dev server's own. */
  dev?: boolean
}

export interface RequestStepOptions {
  database: () => Database
  /** `app.baseURL`. */
  baseURL: string
  /** The admin's path below `app.baseURL`, which no row redirects. */
  adminPath: string
}

const plain = (status: number, text: string, headers: Record<string, string> = {}) =>
  new Response(text, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", ...headers },
  })

function below(pathname: string, baseURL: string): string | undefined {
  const base = baseURL.replace(/\/+$/, "")
  if (base === "") return pathname
  if (pathname === base) return "/"
  return pathname.startsWith(`${base}/`) ? pathname.slice(base.length) : undefined
}

/** A URL path as an entry's `path` is written, or as it is when it is not valid percent-encoded text. */
export function decodedPath(path: string): string {
  try {
    return decodeURIComponent(path)
  } catch {
    return path
  }
}

/** A target as a header holds it: what is not printable ASCII percent-encoded. */
const asLocation = (target: string) => target.toWellFormed().replace(/[^\x21-\x7e]+/g, (run) => encodeURIComponent(run))

const inAdmin = (path: string, adminPath: string) => path === adminPath || path.startsWith(`${adminPath}/`)

/**
 * The tenant source's gate, which answers before every stage of the request: a host nobody owns 404, a `suspended` tenant's
 * site 503, its admin aside.
 */
export function createGate({ baseURL, adminPath, dev = false }: GateOptions) {
  return (event: HamurEvent): Response | undefined => {
    if (!dev && unownedRequestHost(event)) return plain(404, UNOWNED)
    const path = below(event.url.pathname, baseURL)
    if (path === undefined || inAdmin(path, adminPath)) return undefined
    if (isSuspended(useSiteConfig(event).tenant)) return plain(503, SUSPENDED, { "retry-after": "3600" })
    return undefined
  }
}

/** Why a `cms_redirects` row cannot answer, or `undefined` for one that can: a path on this site and a redirect status. */
export function redirectRowProblem(toPath: unknown, status: unknown): string | undefined {
  if (typeof toPath !== "string" || !/^\/(?![/\\])[^\x00-\x1f\x7f]*$/.test(toPath))
    return `to_path must be a path on this site, one "/" first and never "//" or a scheme (got ${JSON.stringify(toPath)})`
  if (!REDIRECT_STATUSES.has(Number(status)))
    return `status must be 301, 302, 307 or 308 (got ${JSON.stringify(status)})`
  return undefined
}

/** The rows this instance logged as skipped, so a path asked again does not log again. */
const WARNED_MAX = 1_000
const warned = new Set<string>()

function warnSkipped(event: HamurEvent, tenant: string, from: string, problem: string): void {
  const key = `${tenant}\n${from}`
  if (warned.has(key)) return
  if (warned.size >= WARNED_MAX) warned.delete(warned.values().next().value!)
  warned.add(key)
  event.log
    .child({ name: "cms" })
    .warn(`cms: the cms_redirects row of ${tenant} from ${JSON.stringify(from)} is skipped: ${problem}`)
}

/** The CMS's request step: a `cms_redirects` row of a `GET` or `HEAD` path answers its status to `to_path`, never stored by a cache. */
export function createRequestStep({ database, baseURL, adminPath }: RequestStepOptions) {
  const base = baseURL.replace(/\/+$/, "")
  return async (event: HamurEvent): Promise<Response | undefined> => {
    if (isPrerender(event.request)) return undefined
    const { method } = event.request
    if (method !== "GET" && method !== "HEAD") return undefined
    const path = below(event.url.pathname, baseURL)
    if (path === undefined || inAdmin(path, adminPath)) return undefined
    const { tenant } = useSiteConfig(event)
    const row = await database().first<{ to_path: unknown; status: unknown }>`select to_path, status
      from cms_redirects where tenant_id = ${tenant} and from_path in (${path}, ${decodedPath(path)})
      order by case when from_path = ${path} then 0 else 1 end`
    if (!row) return undefined
    const problem = redirectRowProblem(row.to_path, row.status)
    if (problem) {
      warnSkipped(event, tenant, path, problem)
      return undefined
    }
    const target = asLocation(`${base}${row.to_path as string}`)
    const hash = target.indexOf("#")
    const [to, fragment] = hash === -1 ? [target, ""] : [target.slice(0, hash), target.slice(hash)]
    const location = to.includes("?") ? target : `${to}${event.url.search}${fragment}`
    return new Response(null, { status: Number(row.status), headers: { location, "cache-control": "no-store" } })
  }
}
