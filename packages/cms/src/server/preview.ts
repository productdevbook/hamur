import type { Database } from "@hamur/db"
import { bypassCache, signURL, useSiteConfig, verifySignedURL, type HamurEvent } from "hamur/server"
import { callerOf, isPrerender, signatureOf } from "hamur/server/internal"

/** The entry a preview link opens, for the request that carried it. */
export interface PreviewEntry {
  tenant: string
  collection: string
  id: string
}

const previews = new WeakMap<HamurEvent, PreviewEntry>()

const LIFETIME = 86_400

/** `cms-preview:<tenant>:<collection>/<id>`, the purpose a preview link is signed for. */
export const previewPurpose = ({ tenant, collection, id }: PreviewEntry): string =>
  `cms-preview:${tenant}:${collection}/${id}`

/** A link of 24 hours to `path` (an app path, `app.baseURL` included) that shows the entry's latest row there. */
export const previewLink = (path: string, entry: PreviewEntry): Promise<string> =>
  signURL(path, { ttl: LIFETIME, purpose: previewPurpose(entry) })

/** The entry the preview link of `event`, or of a request that called it in process, opens. */
export function previewOf(event: HamurEvent): PreviewEntry | undefined {
  for (let at: HamurEvent | undefined = event; at; at = callerOf(at.request)) {
    const entry = previews.get(at)
    if (entry) return entry
  }
  return undefined
}

/**
 * A `GET` or `HEAD` of `path` (below `app.baseURL`) whose link is signed for an entry of the tenant at that path reads that entry's
 * latest row and no cache; any other link reads as a visitor's request, with no error. Only a link that is well formed and not
 * expired reaches the database.
 */
export async function readPreviewLink(event: HamurEvent, path: string, database: () => Database): Promise<void> {
  const { method } = event.request
  if (method !== "GET" && method !== "HEAD") return
  if (!signatureOf(event.url) || isPrerender(event.request)) return
  const stored = storedPath(path)
  // PostgreSQL refuses a NUL in text, and no entry's path holds one
  if (stored.includes("\0")) return
  const { tenant } = useSiteConfig(event)
  const rows = await database().sql<{ collection: string; id: string }>`select collection, id from cms_entries
    where tenant_id = ${tenant} and path in (${path}, ${stored}) and trashed_at is null order by collection, locale, id`
  for (const { collection, id } of rows) {
    const entry = { tenant, collection: String(collection), id: String(id) }
    if (!(await signedFor(event, entry))) continue
    previews.set(event, entry)
    bypassCache(event)
    return
  }
}

/** The request's path as an entry may hold it: decoded, without a trailing slash. */
function storedPath(path: string): string {
  const bare = path.length > 1 ? path.replace(/\/$/, "") : path
  try {
    return decodeURIComponent(bare)
  } catch {
    return bare
  }
}

/** `false` for an app without a key too: no link of it can be valid, and a made-up one is no error of the page. */
const signedFor = (event: HamurEvent, entry: PreviewEntry): Promise<boolean> =>
  verifySignedURL(event, { purpose: previewPurpose(entry) }).then(
    () => true,
    () => false,
  )
