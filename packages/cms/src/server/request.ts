import type { Database } from "@hamur/db"
import { useSiteConfig, type HamurEvent } from "hamur/server"
import { isPrerender, unownedRequestHost } from "hamur/server/internal"
import { tenantStatus } from "./tenants.ts"

export const SUSPENDED = "This site is suspended."
export const UNOWNED = "No site answers at this address."

export interface RequestStepOptions {
  database: () => Database
  /** `cms.tenancy` is set: a host that is neither a tenant's nor the base site's answers 404. */
  tenancy: boolean
  /** `app.baseURL`. */
  baseURL: string
  /** The admin's path below `app.baseURL`, which a suspended site keeps. */
  adminPath: string
  /** `hamur dev`, whose host is the dev server's own. */
  dev?: boolean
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

/**
 * The CMS's step before any cache: a host nobody owns under `cms.tenancy` answers 404; a `suspended` tenant's site 503, its
 * admin aside; a `cms_redirects` row of a `GET` or `HEAD` path its status to `to_path`, never stored by a cache.
 */
export function createRequestStep({ database, tenancy, baseURL, adminPath, dev = false }: RequestStepOptions) {
  const base = baseURL.replace(/\/+$/, "")
  return async (event: HamurEvent): Promise<Response | undefined> => {
    if (isPrerender(event.request)) return undefined
    if (tenancy && !dev && unownedRequestHost(event)) return plain(404, UNOWNED)
    const path = below(event.url.pathname, baseURL)
    if (path === undefined || path === adminPath || path.startsWith(`${adminPath}/`)) return undefined
    const { tenant } = useSiteConfig(event)
    if (tenantStatus(tenant) === "suspended") return plain(503, SUSPENDED, { "retry-after": "3600" })
    const { method } = event.request
    if (method !== "GET" && method !== "HEAD") return undefined
    const row = await database().first<{ to_path: string; status: number | string }>`select to_path, status
      from cms_redirects where tenant_id = ${tenant} and from_path = ${path}`
    if (!row) return undefined
    const target = row.to_path.startsWith("/") ? `${base}${row.to_path}` : row.to_path
    const location = target.includes("?") ? target : `${target}${event.url.search}`
    return new Response(null, { status: Number(row.status), headers: { location, "cache-control": "no-store" } })
  }
}
