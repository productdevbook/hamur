import type { Database } from "@hamur/db"
import { useSiteConfig, type HamurEvent } from "hamur/server"
import { isPrerender, sourceAnswers, unownedRequestHost } from "hamur/server/internal"
import { domainOf } from "./dns.ts"
import { live } from "./live.ts"
import { MEDIA_ROUTE } from "./media-url.ts"
import { entryAt } from "./entry-at.ts"
import { pagesFor, type Pages, type SiteLocales } from "./locales.ts"
import { fileEntryPlace, type MixedFiles } from "./mixed-files.ts"
import { answeredForm, decodedPath, partsOf, resolvedTarget, urlPath, withoutSlash } from "./paths.ts"
import { previewOf, readPreviewLink } from "./preview.ts"
import { statement } from "./publish.ts"
import { isSuspended } from "./tenants.ts"

export const SUSPENDED = "This site is suspended."
export const UNOWNED = "No site answers at this address."
export const UNAVAILABLE = "This site is not available right now. Try again in a few minutes."

const REDIRECT_STATUSES: ReadonlySet<number> = new Set([301, 302, 307, 308])

/** Whether a request is an access token's, whatever session is beside it. */
export const usesToken = ({ request }: HamurEvent): boolean =>
  /^bearer(?: |$)/i.test(request.headers.get("authorization")?.trim() ?? "")

export interface GateOptions {
  /** `app.baseURL`. */
  baseURL: string
  /** The admin's path below `app.baseURL`, which a suspended site keeps. */
  adminPath: string
  /** `hamur dev`, whose host is the dev server's own. */
  dev?: boolean
  /** Why the database of a site cannot be used now, as the log says it; none for a site that can be served. */
  problemOf?(tenant: string): Promise<string | undefined>
}

export interface RequestStepOptions {
  database: (tenant: string) => Database
  /** `app.baseURL`. */
  baseURL: string
  /** The admin's path below `app.baseURL`, which no row redirects. */
  adminPath: string
  /** `app.trailingSlash`, the form a redirect's target is answered in. */
  trailingSlash?: string
  /** The file entries of the collections of files and rows, whose paths no row holds. */
  files?: MixedFiles
  /** The locales of `@hamur/i18n`, in whose paths the pages of the entries are. */
  locales?: SiteLocales
  /** Whether the one who asks may read the collection, whose `slug` rows answer them alone: a target is the address of an entry. */
  mayRead(event: HamurEvent, collection: string): Promise<boolean>
  /** The output of the request's site that answers `path`, which no row hides. */
  outputAt?(event: HamurEvent, path: string): Promise<string | undefined>
}

export const plain = (status: number, text: string, headers: Record<string, string> = {}) =>
  new Response(text, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", ...headers },
  })

/** `pathname` below `app.baseURL`, `undefined` outside it. */
export function below(pathname: string, baseURL: string): string | undefined {
  const base = baseURL.replace(/\/+$/, "")
  if (base === "") return pathname
  if (pathname === base) return "/"
  return pathname.startsWith(`${base}/`) ? pathname.slice(base.length) : undefined
}

/** A target as a header holds it: what is not printable ASCII percent-encoded. */
const asLocation = (target: string) => target.toWellFormed().replace(/[^\x21-\x7e]+/g, (run) => encodeURIComponent(run))

export const inAdmin = (path: string, adminPath: string) => path === adminPath || path.startsWith(`${adminPath}/`)

/** What the admin deployment of a static site serves, as `servedPaths` reads it once. */
export interface ServedPaths {
  /** Each with the paths below it. */
  roots: string[]
  signIn: string
}

/** An app path as the `URL` of a request holds it, without a slash at its end. */
const asked = (path: string) => withoutSlash(new URL(path, "http://site").pathname)

export function servedPaths(adminPath: string, login: string, buildAssetsDir: string): ServedPaths {
  const signIn = asked(login)
  const assets = asked(buildAssetsDir)
  // Below "/" is the whole site.
  const roots = [asked(adminPath), "/api/_cms", "/_hamur", assets, signIn].filter((root) => root !== "/")
  return { roots, signIn }
}

/** The app's sign-in page and the paths below it, and the routes of `@hamur/auth`. */
export function signInPaths(login: string): ServedPaths {
  const signIn = asked(login)
  return { roots: ["/_hamur/auth", signIn].filter((root) => root !== "/"), signIn }
}

/** Whether the admin deployment answers `path`, the path of a request below `app.baseURL`: whole segments, nothing decoded. */
export const servesPath = (path: string | undefined, { roots, signIn }: ServedPaths): boolean =>
  path !== undefined && (path === signIn || roots.some((root) => inAdmin(path, root)))

/** Below `app.baseURL`: what a TLS terminator asks before it requests a certificate for a host. */
export const DOMAIN_CHECK = "/_hamur/cms/domains/check"

const answer = (status: 200 | 404) => new Response(null, { status, headers: { "cache-control": "no-store" } })

/**
 * `GET /_hamur/cms/domains/check?domain=<host>`: 200 for a verified domain of a site, else 404, with no body and no reason. The
 * tenant source is asked, whose answers and misses are kept, bounded and shared as those of requests are.
 */
export async function answerDomainCheck(event: HamurEvent): Promise<Response> {
  const { method } = event.request
  const host = domainOf(event.url.searchParams.get("domain"))
  if ((method !== "GET" && method !== "HEAD") || host === undefined) return answer(404)
  return answer((await sourceAnswers(host).catch(() => false)) ? 200 : 404)
}

/**
 * The tenant source's gate, which answers before every stage of the request: the domain check of a TLS terminator on any host, since
 * it asks at the server's own address, a host nobody owns 404, a site whose own database
 * cannot be used now 503, its admin too, and a `suspended` tenant's site 503, its admin and the uploads the admin signed a URL for aside. A preview link is read here, before every cache.
 */
export function createGate({ baseURL, adminPath, dev = false, problemOf }: GateOptions) {
  return async (event: HamurEvent): Promise<Response | undefined> => {
    const path = below(event.url.pathname, baseURL)
    if (path === DOMAIN_CHECK) return answerDomainCheck(event)
    if (!dev && unownedRequestHost(event)) return plain(404, UNOWNED)
    if ((await problemOf?.(useSiteConfig(event).tenant)) !== undefined)
      return plain(503, UNAVAILABLE, { "retry-after": "60" })
    if (path === undefined || inAdmin(path, adminPath)) return undefined
    if (event.request.method === "PUT" && path.startsWith(MEDIA_ROUTE)) return undefined
    if (isSuspended(useSiteConfig(event).tenant)) return plain(503, SUSPENDED, { "retry-after": "3600" })
    await readPreviewLink(event)
    return undefined
  }
}

/** The target of a `cms_redirects` row as it is stored and walked, or why it cannot be one. */
export function redirectTargetOf(to: unknown, status: unknown): { to: string } | { problem: string } {
  const typed = redirectRowProblem(to, status)
  if (typed) return { problem: typed }
  const resolved = resolvedTarget(to as string)
  const problem = redirectRowProblem(resolved, status)
  return problem ? { problem } : { to: resolved }
}

/** The `request` hook of an app without `cms.tenancy`, which has no tenant source and so no gate: it reads the preview link as early. */
export function createPreviewHook({ baseURL, adminPath }: Omit<RequestStepOptions, "database" | "mayRead">) {
  return async (event: HamurEvent): Promise<void> => {
    const path = below(event.url.pathname, baseURL)
    if (path !== undefined && !inAdmin(path, adminPath)) await readPreviewLink(event)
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

/** The rows one walk follows; the next request goes on from the last target. */
const WALK_MAX = 10

interface RedirectRow {
  from_path: string
  source: "slug" | "manual"
  status: number | string
  to_path: string | null
  collection: string | null
  entry_id: string | null
  entry_path: string | null
  entry_locale: string | null
}

/** The rows of `paths`, the one of the first before the other. A `slug` row has its entry's path while it is live. */
const rowsFrom = (tenant: string, paths: readonly [string, string], now: Date) =>
  statement((bind) => {
    return `SELECT r.from_path, r.source, r.status, r.to_path, r.collection, r.entry_id, t.path AS entry_path, t.locale AS entry_locale FROM cms_redirects r LEFT JOIN cms_entries t ON t.tenant_id = r.tenant_id AND t.collection = r.collection AND t.id = r.entry_id AND ${live(bind, "t", now)} WHERE r.tenant_id = ${bind(tenant)} AND r.from_path IN (${paths.map((path) => bind(path)).join(", ")}) ORDER BY CASE WHEN r.from_path = ${bind(paths[0])} THEN 0 ELSE 1 END`
  })

const PERMANENT = new Set([301, 308])

/** The status of a walk: the first row's, temporary once a later row is. */
const statusOf = (first: number, later: number) =>
  PERMANENT.has(later) ? first : first === 301 ? 302 : first === 308 ? 307 : first

/**
 * The CMS's request step. A `cms_redirects` row of a `GET` or `HEAD` path answers while no live entry and no output holds the
 * path, and a `slug` row while its entry is live, for who may read its collection, at the path of that entry's page in its locale; what makes a row answer or not is read at the request, so no
 * write has to follow a publish or a date. Paths are compared without a slash at their end and the target is sent in the form of
 * `app.trailingSlash`. A chain is followed to its last target and answered in one hop, never stored by a cache.
 */
export function createRequestStep({
  database,
  baseURL,
  adminPath,
  trailingSlash,
  files,
  locales,
  mayRead,
  outputAt,
}: RequestStepOptions) {
  const base = baseURL.replace(/\/+$/, "")
  /** The target of the row that answers `path`, as it is in the URL. */
  const targetOf = async (event: HamurEvent, pages: Pages, tenant: string, path: string, now: Date) => {
    const db = database(tenant)
    const paths = [path, decodedPath(path)] as const
    const rows = await db.sql<RedirectRow>`${rowsFrom(tenant, paths, now)}`
    if (!rows.length || (await entryAt({ db, tenant, files, pages, now }, paths))) return undefined
    if (await outputAt?.(event, path)) return undefined
    for (const row of rows) {
      const slug = row.source === "slug"
      if (slug && !(await mayRead(event, row.collection!))) continue
      const held =
        slug && files ? await fileEntryPlace(db, tenant, files, row.collection!, row.entry_id!, now) : undefined
      const entry =
        held === undefined && row.entry_path !== null
          ? { path: row.entry_path, locale: row.entry_locale ?? "" }
          : (held ?? null)
      const page = slug && entry ? await pages.at(entry.path, entry.locale) : undefined
      if (slug && !page) continue
      const target = redirectTargetOf(page ? urlPath(page.path) : row.to_path, row.status)
      if ("to" in target) return { to: target.to, status: Number(row.status), slug, origin: page?.origin ?? "" }
      warnSkipped(event, tenant, row.from_path, target.problem)
    }
    return undefined
  }
  return async (event: HamurEvent): Promise<Response | undefined> => {
    if (isPrerender(event.request) || previewOf(event)) return undefined
    const { method } = event.request
    if (method !== "GET" && method !== "HEAD") return undefined
    const asked = below(event.url.pathname, baseURL)
    if (asked === undefined || inAdmin(asked, adminPath)) return undefined
    const path = withoutSlash(asked)
    const { tenant } = useSiteConfig(event)
    const now = new Date()
    const pages = pagesFor(event, locales, baseURL)
    const first = await targetOf(event, pages, tenant, path, now)
    if (!first) return undefined
    let { status, origin } = first
    let last = partsOf(first.to)
    let ended = first.slug
    for (let rows = 1; !ended && rows < WALK_MAX && !inAdmin(last.path, adminPath); rows++) {
      const next = await targetOf(event, pages, tenant, last.path, now)
      if (!next) break
      const parts = partsOf(next.to)
      last = { path: parts.path, query: parts.query || last.query, fragment: parts.fragment || last.fragment }
      status = statusOf(status, next.status)
      ended = next.slug
      origin = next.origin
    }
    if (origin === "" && decodedPath(last.path) === decodedPath(path)) return undefined
    const location = asLocation(
      `${origin}${base}${answeredForm(last.path, trailingSlash)}${last.query || event.url.search}${last.fragment}`,
    )
    return new Response(null, { status, headers: { location, "cache-control": "no-store" } })
  }
}
