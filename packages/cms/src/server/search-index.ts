/// <reference path="../env.d.ts" />
import { searchIndexOf, type SearchIndex } from "@hamur/content/db"
import type { ContentEntry } from "@hamur/content"
import {
  cacheTag,
  createError,
  revalidateTag,
  useSiteConfig,
  useStorage,
  withLock,
  type HamurEvent,
} from "hamur/server"
import { isCacheFork, isPrerender, sha256Hex } from "hamur/server/internal"
import { collectionTag } from "./cache-tags.ts"
import { refusePrerender } from "./entries.ts"
import { isOpen, pathOf } from "./outputs.ts"
import { tenantBlobPath } from "./keys.ts"
import { below } from "./request.ts"

/** The payload of `cms:search`. */
export interface SearchRun {
  tenant: string
  collection: string
}

/** What the last runs of `cms:search` left for one collection of a tenant. */
interface SearchState {
  /** The hash of the index stored last, the name of its file. */
  hash?: string
  /** Why the last run stored no index. */
  message?: string
}

export interface SearchBlob {
  put(pathname: string, body: Uint8Array<ArrayBuffer>, options: { contentType: string }): Promise<unknown>
  get(pathname: string): Promise<Blob | undefined>
  serve(event: HamurEvent, pathname: string, options: { cacheControl: string }): Promise<Response>
}

export interface SearchIndexOptions {
  /** `cms.search.collections`; none on a static preset. */
  collections: readonly string[]
  /** `cms.search.maxBytes`. */
  maxBytes: number
  /** `app.baseURL`. */
  baseURL: string
  /** The entries of a collection a visitor of the tenant reads now. */
  entries(tenant: string, collection: string): Promise<readonly ContentEntry[]>
  blob(): SearchBlob
  /** Hands a run to `cms:search`. */
  enqueue(run: SearchRun): Promise<void>
  /** Waits for the rest of a burst, `ms` or until `signal` aborts; default a timer. */
  wait?(ms: number, signal?: AbortSignal): Promise<void>
}

type Log = { warn(message: string): void }

/** Resolves after `ms`, or at once when the server drains, so the index is stored before it stops. */
const pause = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (signal?.aborted) return resolve()
    const done = () => {
      clearTimeout(timer)
      signal?.removeEventListener("abort", done)
      resolve()
    }
    const timer = setTimeout(done, ms)
    signal?.addEventListener("abort", done)
  })

const FOLDER = "/_hamur/cms/search/"
const FILE = /^([^/]+)\.([0-9a-f]{64})\.json$/
const IMMUTABLE = "public, max-age=31536000, immutable"
/** How long a run waits for the other publishes of a burst before it reads the rows. */
export const BURST_MS = 10_000
/** The lease of a run's lock, in seconds. */
const LEASE = 120
/** The parsed indexes one instance keeps for `searchCollection`. */
const HELD_MAX = 16

const part = (value: string) => encodeURIComponent(value)
const stateKey = ({ tenant, collection }: SearchRun) => `cms:search:${part(tenant)}:${part(collection)}`
const askedKey = ({ tenant, collection }: SearchRun) => `cms:search-asked:${part(tenant)}:${part(collection)}`

const UNITS = [
  [1024 * 1024, "MiB"],
  [1024, "KiB"],
] as const

/** `bytes` with one decimal at most, `round` choosing it. */
function sizeText(bytes: number, round: (value: number) => number): string {
  const [unit, name] = UNITS.find(([size]) => bytes >= size) ?? [1, "B"]
  return `${round((bytes / unit) * 10) / 10} ${name}`
}

const notFound = () =>
  new Response("No search index answers at this address.", {
    status: 404,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  })

const decoded = (value: string): string | undefined => {
  try {
    return decodeURIComponent(value)
  } catch {
    return undefined
  }
}

/**
 * The search index of each collection of `cms.search.collections`, one per tenant: `run` is the body of `cms:search`, which stores
 * it as `<tenant>/search/<collection>/<hash>.json`; `answer` serves it, `hashes` names it in a page's payload and `reader` gives it
 * to `searchCollection`.
 */
export function createSearchIndexes({
  collections,
  maxBytes,
  baseURL,
  entries,
  blob,
  enqueue,
  wait = pause,
}: SearchIndexOptions) {
  const states = () => useStorage("data")
  const stateOf = async (run: SearchRun): Promise<SearchState> =>
    (await states().getItem<SearchState>(stateKey(run))) ?? {}
  const fileOf = ({ tenant, collection }: SearchRun, hash: string) =>
    tenantBlobPath(tenant, "search", collection, `${hash}.json`)

  async function build(run: SearchRun, leaseEnd: number, log: Log): Promise<void> {
    const { tenant, collection } = run
    const named = `cms search index of ${JSON.stringify(collection)} for site ${JSON.stringify(tenant)}`
    const open = (await entries(tenant, collection)).filter((entry) => {
      const path = pathOf(entry)
      return path !== undefined && isOpen(path)
    })
    const bytes = new TextEncoder().encode(JSON.stringify(searchIndexOf(open)))
    const held = await stateOf(run)
    const store = async (state: SearchState): Promise<boolean> => {
      if (Date.now() >= leaseEnd) {
        log.warn(`${named} took longer than ${LEASE} seconds; the previous index stays`)
        return false
      }
      await states().setItem(stateKey(run), state)
      return true
    }
    if (bytes.length > maxBytes) {
      const message = `${named} is ${sizeText(bytes.length, Math.ceil)}, over cms.search.maxBytes (${sizeText(maxBytes, Math.round)}); the previous index stays`
      log.warn(message)
      await store({ ...held, message })
      return
    }
    const hash = await sha256Hex(bytes)
    if (held.hash === hash) {
      if (held.message !== undefined) await store({ hash })
      return
    }
    await blob().put(fileOf(run, hash), bytes, { contentType: "application/json" })
    if (await store({ hash })) await revalidateTag(collectionTag(tenant, collection), { mode: "expire" })
  }

  const parsed = new Map<string, Promise<SearchIndex>>()
  const load = (path: string): Promise<SearchIndex> => {
    const found = parsed.get(path)
    parsed.delete(path)
    const index =
      found ??
      (async () => {
        const file = await blob().get(path)
        if (!file) throw createError({ status: 503, message: "The search index is not in storage" })
        return JSON.parse(await file.text()) as SearchIndex
      })()
    parsed.set(path, index)
    if (parsed.size > HELD_MAX) parsed.delete(parsed.keys().next().value!)
    if (!found) index.catch(() => parsed.get(path) === index && parsed.delete(path))
    return index
  }

  /** The state of `collection` for the request's tenant, tagged when the request fills a cache. */
  async function readFor(event: HamurEvent, names: readonly string[]): Promise<Array<[SearchRun, SearchState]>> {
    const { tenant } = useSiteConfig(event)
    if (names.length && isCacheFork(event))
      await cacheTag(event, ...names.map((collection) => collectionTag(tenant, collection)))
    return Promise.all(
      names.map(async (collection): Promise<[SearchRun, SearchState]> => {
        const run = { tenant, collection }
        return [run, await stateOf(run)]
      }),
    )
  }

  return {
    /**
     * Builds the index of one collection of a tenant, once for a burst: a run that finds the lock held leaves its mark for the run
     * that holds it, which enqueues one more when the mark came after it read the rows.
     */
    async run(payload: SearchRun, { log, signal }: { log: Log; signal?: AbortSignal }): Promise<void> {
      const { tenant, collection } = payload ?? {}
      if (typeof tenant !== "string" || tenant === "" || !collections.includes(collection)) {
        log.warn(
          `cms:search takes { tenant, collection } with a collection of cms.search.collections (got ${JSON.stringify(payload)})`,
        )
        return
      }
      const run = { tenant, collection }
      let seen: string | undefined = crypto.randomUUID()
      await states().setItem(askedKey(run), seen)
      let locked = false
      try {
        await withLock(
          stateKey(run),
          async () => {
            locked = true
            const leaseEnd = Date.now() + LEASE * 1000
            await wait(BURST_MS, signal)
            seen = await states().getItem<string>(askedKey(run))
            await build(run, leaseEnd, log)
          },
          { ttl: LEASE },
        )
      } finally {
        if (locked && (await states().getItem<string>(askedKey(run))) !== seen) await enqueue(run)
      }
    },
    /** Enqueues a run for a collection that has an index; nothing for any other. */
    async ask(tenant: string, collection: string): Promise<void> {
      if (collections.includes(collection)) await enqueue({ tenant, collection })
    },
    /** `GET` and `HEAD` of `/_hamur/cms/search/<collection>.<hash>.json` below `app.baseURL`; 404 for a hash the tenant does not have. */
    async answer(event: HamurEvent): Promise<Response | undefined> {
      const { method } = event.request
      if (!collections.length || (method !== "GET" && method !== "HEAD") || isPrerender(event.request)) return undefined
      const path = below(event.url.pathname, baseURL)
      if (!path?.startsWith(FOLDER)) return undefined
      const [, name, hash] = FILE.exec(path.slice(FOLDER.length)) ?? []
      const collection = name === undefined ? undefined : decoded(name)
      if (collection === undefined || hash === undefined || !collections.includes(collection)) return notFound()
      try {
        const file = fileOf({ tenant: useSiteConfig(event).tenant, collection }, hash)
        return await blob().serve(event, file, { cacheControl: IMMUTABLE })
      } catch (error) {
        if ((error as { status?: unknown }).status === 404) return notFound()
        throw error
      }
    },
    /** The hash of each collection's index for the request's site, `null` before the first one is stored: `payload.cms.search`. */
    async hashes(event: HamurEvent): Promise<Record<string, string | null>> {
      const found = await readFor(event, collections)
      return Object.fromEntries(found.map(([{ collection }, { hash }]) => [collection, hash ?? null]))
    },
    /** `DbStore.searchIndex`: what reads the stored index of `collection`, an empty one before the first is stored. */
    reader(collection: string): ((event: HamurEvent) => Promise<SearchIndex>) | undefined {
      if (!collections.includes(collection)) return undefined
      return async (event) => {
        refusePrerender(collection, { event, prerender: import.meta.prerender === true || isPrerender(event.request) })
        const [[run, { hash }]] = (await readFor(event, [collection])) as [[SearchRun, SearchState]]
        return hash === undefined ? searchIndexOf([]) : load(fileOf(run, hash))
      }
    },
    /** The collections whose index the last run could not store, for the dashboard. */
    async problems(tenant: string): Promise<Array<{ collection: string; message: string }>> {
      const found = await Promise.all(
        collections.map(async (collection) => ({ collection, ...(await stateOf({ tenant, collection })) })),
      )
      return found.flatMap(({ collection, message }) => (message === undefined ? [] : [{ collection, message }]))
    },
  }
}
