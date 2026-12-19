import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2405, HAMUR_E2406 } from "../shared/diagnostics/texts/server.ts"
import {
  bodyBytes,
  cacheFork,
  cappedBody,
  createCache,
  declaredLength,
  entryLimit,
  isCachedResponse,
  SKIPPED,
  type CachedResponse,
} from "./cache.ts"
import { cacheSite } from "./utils.ts"
import { checkCacheTag, pathTag } from "./cache-tag.ts"
import { shown } from "./cache-key.ts"
import { requestStore } from "./context.ts"
import { skipsCaches } from "./draft.ts"
import { createEvent, eventInternals, reportError, type HamurEvent } from "./event.ts"
import { sharedCredential, takeLive, type BufferedAnswer, type FetchCacheCall } from "./fetch.ts"
import type { ServerCacheOptions } from "../shared/fetch.ts"

const OWNER = "$fetch serverCache"
const CREDENTIALS = ["cookie", "authorization"]
const UNCACHEABLE = /(^|[\s,])(no-store|no-cache|private)([\s,=]|$)/i

type Filled = CachedResponse | Response
type FetchEntries = ReturnType<typeof createCache<Filled>>

const caches = new Map<string, FetchEntries>()

/** One engine per lifetime, so concurrent calls with the same options share a fill; tags go with each call. */
function entriesOf({
  maxAge,
  swr,
  staleMaxAge,
  profile,
  maxResolveTime,
  staleIfError,
}: ServerCacheOptions): FetchEntries {
  const id = [maxAge, swr, staleMaxAge, profile, maxResolveTime, staleIfError]
    .map((value) => (typeof value === "string" ? JSON.stringify(value) : String(value)))
    .join(",")
  let entries = caches.get(id)
  if (!entries) {
    entries = createCache<Filled>(
      "fetch",
      cacheFetch,
      { maxAge, swr, staleMaxAge, profile, maxResolveTime, staleIfError },
      isCachedResponse,
      "fetch",
      OWNER,
    )
    caches.set(id, entries)
  }
  return entries
}

function namesOf(value: unknown, field: string, check: (name: string) => string): string[] {
  if (value === undefined) return []
  if (!Array.isArray(value) || !value.every((item) => typeof item === "string"))
    throw new DiagnosticError(HAMUR_E2405, { owner: OWNER, field, got: shown(value) })
  return value.map(check)
}

/** 2xx but not 206, no `set-cookie`, and no `no-store`, `no-cache` or `private` in `cache-control`. */
function storable(value: Filled): boolean {
  if (value instanceof Response) return false
  const { status, headers } = value
  if (status < 200 || status > 299 || status === 206) return false
  return !headers.some(
    ([name, value]) => name === "set-cookie" || (name === "cache-control" && UNCACHEABLE.test(value)),
  )
}

/** The answer's bytes, or the answer itself, live, once its body passes the entry cap of the `cache:functions` provider. */
async function filled(response: Response, signal: AbortSignal | undefined, tiers: string[]): Promise<Filled> {
  const limit = await entryLimit(tiers, undefined, OWNER)
  const declared = declaredLength(response)
  if (limit !== undefined && declared !== undefined && declared > limit) return response
  const read = limit === undefined ? await bodyBytes(response, signal) : await cappedBody(response, limit, signal)
  if (read instanceof Response) return read
  return { status: response.status, statusText: response.statusText, headers: [...response.headers], body: read }
}

/** The event of a call made by no request, for its cache fork. */
function noRequest(url: string): HamurEvent {
  const event = createEvent(new Request(url))
  eventInternals(event).client = null
  return event
}

/** The `serverCache` of a `$fetch` `GET` or `HEAD` call, keyed `fetch:<sha256(method, URL, varies)>`; an in-process call of an app with tenants has `cacheSite` in front, since the answer is its tenant's. */
export async function cacheFetch({
  options,
  method,
  url,
  headers,
  path,
  event,
  run,
  state,
}: FetchCacheCall): Promise<BufferedAnswer | Response> {
  if (typeof options !== "object" || options === null)
    throw new DiagnosticError(HAMUR_E2406, { owner: OWNER, got: shown(options) })
  const varies = [...new Set(namesOf(options.varies, "varies", (name) => name.toLowerCase()))].sort()
  const tags = namesOf(options.tags, "tags", (tag) => checkCacheTag(tag, false))
  for (const name of CREDENTIALS) if (headers.has(name) && !varies.includes(name)) throw sharedCredential(name)
  const entries = entriesOf(options)
  const current = event ?? requestStore()?.event
  if (skipsCaches(current)) return run()
  const implicit = path === undefined ? undefined : pathTag(path)
  const site =
    path === undefined || !current || eventInternals(current).tenant === undefined ? [] : [cacheSite(current)]
  const key = [...site, `${method} ${url}`, ...varies.map((name) => `${name}: ${headers.get(name) ?? ""}`)].join("\n")
  const stored = await entries.get(
    [key],
    // the in-process request runs below a fork carrying the fill, so the tags of the caches it reads join this entry
    async (signal, fill) =>
      filled(await run(signal, cacheFork(current ?? noRequest(url), [], signal, fill)), signal, entries.tiers()),
    current ? (promise) => current.waitUntil(promise) : () => {},
    (error) => void reportError(current, error, "cache", { handled: false }),
    storable,
    (value) => void (value instanceof Response && takeLive(value) && value.body?.cancel().catch(() => {})),
    undefined,
    implicit === undefined ? tags : [...tags, implicit],
    state && ((_life, _tags, status) => state(status === "HIT" ? "hit" : status === "STALE" ? "stale" : "miss")),
    undefined,
    current,
  )
  if (stored === SKIPPED) return run()
  if (stored instanceof Response) return stored
  return {
    status: stored.status,
    statusText: stored.statusText,
    headers: stored.headers,
    bytes: stored.body as Uint8Array<ArrayBuffer>,
  }
}
