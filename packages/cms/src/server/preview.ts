import { bypassCache, signURL, useSiteConfig, verifySignedURL, type HamurEvent } from "hamur/server"
import { callerOf, isCacheFork, isPrerender, signatureOf } from "hamur/server/internal"

/** The entry a preview link opens, for the request that carried it. */
export interface PreviewEntry {
  tenant: string
  collection: string
  id: string
}

const previews = new WeakMap<HamurEvent, PreviewEntry>()

const LIFETIME = 86_400
const PARAMETER = "cms-preview"

/** `cms-preview:<tenant>:<collection>/<id>`, the purpose a preview link is signed for. */
export const previewPurpose = ({ tenant, collection, id }: PreviewEntry): string =>
  `cms-preview:${tenant}:${collection}/${id}`

/** A link of 24 hours to `path` (a path and query, `app.baseURL` included), which shows the entry's latest row there. */
export function previewLink(path: string, entry: PreviewEntry): Promise<string> {
  const [pathname, search] = path.split(/\?(.*)/s) as [string, string?]
  const query = new URLSearchParams(search)
  query.set(PARAMETER, `${entry.collection}/${entry.id}`)
  return signURL(`${pathname}?${query}`, { ttl: LIFETIME, purpose: previewPurpose(entry) })
}

/** The entry the preview link of `event`, or of a request that called it in process, opens; none on a cache fork, whose answer is for every visitor. */
export function previewOf(event: HamurEvent): PreviewEntry | undefined {
  for (let at: HamurEvent | undefined = event; at; at = callerOf(at.request)) {
    if (isCacheFork(at)) return undefined
    const entry = previews.get(at)
    if (entry) return entry
  }
  return undefined
}

/**
 * A `GET` or `HEAD` whose link is signed for the request's tenant and the entry `cms-preview` names reads that entry's latest row and
 * no cache; any other link reads as a visitor's request, with no error. It reads no table.
 */
export async function readPreviewLink(event: HamurEvent): Promise<void> {
  const { method } = event.request
  if (method !== "GET" && method !== "HEAD") return
  if (!signatureOf(event.url) || isPrerender(event.request)) return
  const named = namedEntry(event.url.searchParams.getAll(PARAMETER))
  if (!named) return
  const entry = { tenant: useSiteConfig(event).tenant, ...named }
  if (!(await signedFor(event, entry))) return
  previews.set(event, entry)
  bypassCache(event)
}

/** The collection and the id of the one `cms-preview` value; an id may hold `/`. */
function namedEntry([value, ...more]: string[]): Pick<PreviewEntry, "collection" | "id"> | undefined {
  if (value === undefined || more.length) return undefined
  const at = value.indexOf("/")
  return at > 0 && at < value.length - 1 ? { collection: value.slice(0, at), id: value.slice(at + 1) } : undefined
}

/** `false` for an app without a key too: no link of it can be valid, and a made-up one is no error of the page. */
const signedFor = (event: HamurEvent, entry: PreviewEntry): Promise<boolean> =>
  verifySignedURL(event, { purpose: previewPurpose(entry) }).then(
    () => true,
    () => false,
  )
