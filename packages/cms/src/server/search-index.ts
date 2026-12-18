/// <reference path="../env.d.ts" />
import { SEARCH_FORMAT, searchIndexOf, type SearchIndex } from "@hamur/content/db"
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
import { fileHash } from "./mixed.ts"
import { below } from "./request.ts"

/** The payload of `cms:search`. */
export interface SearchRun {
  tenant: string
  collection: string
}

/** What an index was built from beside the rows. */
interface IndexFingerprint {
  /** `accessFingerprint` of the build. */
  access: string
  /** The collection's file entries. */
  files: string
  /** `SEARCH_FORMAT`. */
  format: string
}

/** An index file a newer one replaced, deleted `KEEP_REPLACED_MS` after `at`. */
interface ReplacedIndex {
  hash: string
  at: string
  access: string
  /** Whether a page rendered before `at` may still fetch it: every page it holds was readable then. */
  served: boolean
}

/** What the runs of `cms:search` and the sweeps left for one collection of a tenant. */
export interface SearchState {
  /** The hash of the index stored last, the name of its file. */
  hash?: string
  built?: IndexFingerprint
  /** With `message`, what the last run read. */
  refused?: IndexFingerprint
  /** Why the last run stored no index. */
  message?: string
  replaced?: ReplacedIndex[]
  /** When `cms:due` last enqueued a run. */
  asked?: string
}

export interface SearchBlob {
  put(pathname: string, body: Uint8Array<ArrayBuffer>, options: { contentType: string }): Promise<unknown>
  get(pathname: string): Promise<Blob | undefined>
  serve(event: HamurEvent, pathname: string, options: { cacheControl: string }): Promise<Response>
  delete(pathname: string): Promise<void>
}

export interface SearchIndexOptions {
  /** `cms.search.collections`; none on a static preset. */
  collections: readonly string[]
  /** `cms.search.maxBytes`. */
  maxBytes: number
  /** `app.baseURL`. */
  baseURL: string
  /** `accessFingerprint(hamur)` of `hamur/kit`. */
  accessFingerprint: string
  /** The file entries of a mixed collection, none for any other. */
  files(collection: string): Promise<readonly ContentEntry[]>
  /** The sites `sweep` looks after: the base site, those of `site.tenants` and the active ones of `cms_tenants`. */
  tenants(): Promise<readonly string[]>
  /** The entries of a collection a visitor of the tenant reads now. */
  entries(tenant: string, collection: string): Promise<readonly ContentEntry[]>
  blob(): SearchBlob
  /** Hands a run to `cms:search`. */
  enqueue(run: SearchRun): Promise<void>
  /** Waits for the rest of a burst, `ms` or until `signal` aborts; default a timer. */
  wait?(ms: number, signal?: AbortSignal): Promise<void>
}

type Log = { warn(message: string): void }
type SweepLog = { error(error: unknown, message: string): void }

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
/** How long a replaced index file stays. */
export const KEEP_REPLACED_MS = 3_600_000
/** How long a sweep leaves a collection alone after it asked for its index. */
export const HEAL_WAIT_MS = 600_000
/** The most runs one sweep asks for. */
export const HEAL_MAX = 100
/** The lease of the lock a change of a state holds, in seconds, and how often one waits for it. */
const CHANGE_LEASE = 30
const CHANGE_RETRY_MS = 100
const WITHDRAWN = "; the previous index is withdrawn, as it holds a page that is no longer readable"

const part = (value: string) => encodeURIComponent(value)
const stateKey = ({ tenant, collection }: SearchRun) => `cms:search:${part(tenant)}:${part(collection)}`
const askedKey = ({ tenant, collection }: SearchRun) => `cms:search-asked:${part(tenant)}:${part(collection)}`

const pageOf = ({ id }: { id: string }) => id.split("#", 1)[0]!
const since = (at: string): number => Date.now() - Date.parse(at)
const sameFingerprint = (a: IndexFingerprint | undefined, b: IndexFingerprint): boolean =>
  a?.access === b.access && a.files === b.files && a.format === b.format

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
  accessFingerprint,
  files,
  tenants,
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

  /**
   * One change of a state and of the files it names, under a lock of its own: a run and a sweep change the same state. `change` gets
   * the state as it is now; what it answers is stored. `false` when the lock was not free within `patience` milliseconds.
   */
  async function changeState(
    run: SearchRun,
    patience: number,
    change: (state: SearchState) => Promise<SearchState | undefined>,
  ): Promise<boolean> {
    const until = Date.now() + patience
    for (;;) {
      const { ran } = await withLock(
        `cms:search-state:${part(run.tenant)}:${part(run.collection)}`,
        async () => {
          const next = await change(await stateOf(run))
          if (next) await states().setItem(stateKey(run), next)
        },
        { ttl: CHANGE_LEASE },
      )
      if (ran || Date.now() >= until) return ran
      await pause(CHANGE_RETRY_MS)
    }
  }

  const fileHashes = new Map<string, Promise<string>>()
  const hashFiles = async (collection: string) => {
    const hashes = (await files(collection)).map(async (entry) => [entry.id, await fileHash(entry)])
    return sha256Hex(JSON.stringify(await Promise.all(hashes)))
  }
  /** The build's fingerprint of `collection`; its file entries are hashed once per process, under `hamur dev` at each call. */
  async function fingerprintOf(collection: string): Promise<IndexFingerprint> {
    let hashed = import.meta.dev === true ? undefined : fileHashes.get(collection)
    if (!hashed) {
      hashed = hashFiles(collection)
      fileHashes.set(collection, hashed)
      hashed.catch(() => fileHashes.delete(collection))
    }
    return { access: accessFingerprint, files: await hashed, format: SEARCH_FORMAT }
  }

  /** The hash of the state's index, unless other access rules than the build's chose its pages. */
  const currentHash = ({ hash, built }: SearchState): string | undefined =>
    built?.access === accessFingerprint ? hash : undefined

  const servable = (state: SearchState, hash: string): boolean =>
    currentHash(state) === hash ||
    (state.replaced ?? []).some(
      (old) => old.hash === hash && old.served && old.access === accessFingerprint && since(old.at) < KEEP_REPLACED_MS,
    )

  /** Whether the stored index `hash` holds a page that `pages` does not; an index that cannot be read counts as one that does. */
  async function dropsPage(run: SearchRun, hash: string, pages: ReadonlySet<string>): Promise<boolean> {
    try {
      const file = await blob().get(fileOf(run, hash))
      const { sections } = JSON.parse(await file!.text()) as SearchIndex
      return sections.some((section) => !pages.has(pageOf(section)))
    } catch {
      return true
    }
  }

  /** The state's replaced files with its own index added. An index that dropped a page ends the files before it too, which may hold that page. */
  function replacedOf({ hash, built, replaced = [] }: SearchState, dropped: boolean): ReplacedIndex[] {
    const before = dropped ? replaced.map((old) => ({ ...old, served: false })) : replaced
    if (hash === undefined) return before
    return [...before, { hash, at: new Date().toISOString(), access: built?.access ?? "", served: !dropped }]
  }

  async function build(run: SearchRun, leaseEnd: number, log: Log): Promise<void> {
    const { tenant, collection } = run
    const named = `cms search index of ${JSON.stringify(collection)} for site ${JSON.stringify(tenant)}`
    const open = (await entries(tenant, collection)).filter((entry) => {
      const path = pathOf(entry)
      return path !== undefined && isOpen(path)
    })
    const index = searchIndexOf(open)
    const bytes = new TextEncoder().encode(JSON.stringify(index))
    const built = await fingerprintOf(collection)
    const hash = await sha256Hex(bytes)
    const before = await stateOf(run)
    const pages = new Set(index.sections.map(pageOf))
    const dropped = before.hash !== undefined && before.hash !== hash && (await dropsPage(run, before.hash, pages))
    const tooLarge = bytes.length > maxBytes
    let revalidate = false
    const stored = await changeState(run, CHANGE_LEASE * 1000, async (state) => {
      if (Date.now() >= leaseEnd) {
        log.warn(`${named} took longer than ${LEASE} seconds; the previous index stays`)
        return undefined
      }
      const { asked, replaced } = state
      const kept = asked === undefined ? {} : { asked }
      if (tooLarge) {
        const withdrawn = state.hash !== undefined && (dropped || state.built?.access !== accessFingerprint)
        const gone = withdrawn || (state.hash === undefined && state.message?.endsWith(WITHDRAWN) === true)
        const message = `${named} is ${sizeText(bytes.length, Math.ceil)}, over cms.search.maxBytes (${sizeText(maxBytes, Math.round)})${gone ? WITHDRAWN : "; the previous index stays"}`
        log.warn(message)
        if (!withdrawn) return { ...state, refused: built, message }
        revalidate = true
        return { ...kept, refused: built, message, replaced: replacedOf(state, true) }
      }
      revalidate = state.hash !== hash || state.built?.access !== built.access
      if (state.hash === hash) return { ...kept, ...(replaced ? { replaced } : {}), hash, built }
      await blob().put(fileOf(run, hash), bytes, { contentType: "application/json" })
      const old = replacedOf(state, dropped).filter((one) => one.hash !== hash)
      return { ...kept, hash, built, ...(old.length ? { replaced: old } : {}) }
    })
    if (!stored)
      log.warn(`${named} could not be stored, as another change of it holds its lock; the previous index stays`)
    if (revalidate) await revalidateTag(collectionTag(tenant, collection), { mode: "expire" })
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
    /** `GET` and `HEAD` of `/_hamur/cms/search/<collection>.<hash>.json` below `app.baseURL`; 404 for a hash the site does not serve now. */
    async answer(event: HamurEvent): Promise<Response | undefined> {
      const { method } = event.request
      if (!collections.length || (method !== "GET" && method !== "HEAD") || isPrerender(event.request)) return undefined
      const path = below(event.url.pathname, baseURL)
      if (!path?.startsWith(FOLDER)) return undefined
      const [, name, hash] = FILE.exec(path.slice(FOLDER.length)) ?? []
      const collection = name === undefined ? undefined : decoded(name)
      if (collection === undefined || hash === undefined || !collections.includes(collection)) return notFound()
      const run = { tenant: useSiteConfig(event).tenant, collection }
      if (!servable(await stateOf(run), hash)) return notFound()
      try {
        return await blob().serve(event, fileOf(run, hash), { cacheControl: IMMUTABLE })
      } catch (error) {
        if ((error as { status?: unknown }).status === 404) return notFound()
        throw error
      }
    },
    /** The hash of each collection's index for the request's site, `null` for one that has none to serve: `payload.cms.search`. */
    async hashes(event: HamurEvent): Promise<Record<string, string | null>> {
      const found = await readFor(event, collections)
      return Object.fromEntries(found.map(([{ collection }, state]) => [collection, currentHash(state) ?? null]))
    },
    /** `DbStore.searchIndex`: what reads the stored index of `collection`, an empty one for a site that has none to serve. */
    reader(collection: string): ((event: HamurEvent) => Promise<SearchIndex>) | undefined {
      if (!collections.includes(collection)) return undefined
      return async (event) => {
        refusePrerender(collection, { event, prerender: import.meta.prerender === true || isPrerender(event.request) })
        const [[run, state]] = (await readFor(event, [collection])) as [[SearchRun, SearchState]]
        const hash = currentHash(state)
        return hash === undefined ? searchIndexOf([]) : load(fileOf(run, hash))
      }
    },
    /**
     * The search steps of `cms:due`, each while `holds`: asks `cms:search` for every index that is missing or was built from other
     * file entries, access rules or format than the build's, and deletes the replaced files whose time is over.
     */
    async sweep({ holds, log }: { holds(): boolean; log: SweepLog }): Promise<void> {
      if (!collections.length || !holds()) return
      let healed = 0
      for (const tenant of await tenants())
        for (const collection of collections) {
          if (!holds()) return
          const run = { tenant, collection }
          const named = `${JSON.stringify(collection)} for site ${JSON.stringify(tenant)}`
          try {
            const state = await stateOf(run)
            const built = await fingerprintOf(collection)
            const due =
              healed < HEAL_MAX &&
              !sameFingerprint(state.message === undefined ? state.built : state.refused, built) &&
              !(state.asked !== undefined && since(state.asked) < HEAL_WAIT_MS)
            const over = (old: ReplacedIndex) => since(old.at) >= KEEP_REPLACED_MS
            if (due || state.replaced?.some(over)) {
              const asked = due ? { asked: new Date().toISOString() } : {}
              const changed = await changeState(run, 0, async ({ replaced = [], ...now }) => {
                const kept: ReplacedIndex[] = []
                for (const old of replaced) {
                  if (!over(old) || old.hash === now.hash) {
                    if (old.hash !== now.hash) kept.push(old)
                    continue
                  }
                  const file = fileOf(run, old.hash)
                  try {
                    await blob().delete(file)
                  } catch (error) {
                    kept.push(old)
                    log.error(error, `cms: the replaced search index file ${JSON.stringify(file)} could not be deleted`)
                  }
                }
                return { ...now, ...asked, ...(kept.length ? { replaced: kept } : {}) }
              })
              if (due && changed) {
                healed++
                await enqueue(run)
              }
            }
          } catch (error) {
            log.error(error, `cms: the search index of ${named} could not be asked for`)
          }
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
