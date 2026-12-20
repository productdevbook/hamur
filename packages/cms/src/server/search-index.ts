/// <reference path="../env.d.ts" />
import { SEARCH_FORMAT, searchIndexOf, type ReadGrant, type SearchIndex } from "@hamur/content/db"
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
import type { LeaveOut } from "./left-out.ts"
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
  /** `blocksFingerprint` of the build: the blocks the rows were checked with. */
  blocks: string
}

/** An index file a newer one replaced, deleted `KEEP_REPLACED_MS` after `at`. */
interface ReplacedIndex {
  hash: string
  at: string
  access: string
  /** Whether a page rendered before `at` may still fetch it: every page it holds was readable then. */
  served: boolean
  /** A sweep is deleting the file; a run that stores this hash again leaves both its `wanted` and this to the sweeps. */
  deleting?: true
}

/** An ask for an index that no stored index answers yet. */
interface WantedIndex {
  id: string
  at: string
}

/** What the asks, the runs of `cms:search` and the sweeps left for one collection of a tenant. */
export interface SearchState {
  /** The hash of the index stored last, the name of its file. */
  hash?: string
  built?: IndexFingerprint
  /** With `message`, what the last run read and the limit its index was over. */
  refused?: IndexFingerprint & { maxBytes: number }
  /** Why the last run stored no index. */
  message?: string
  replaced?: ReplacedIndex[]
  /** When `cms:due` last enqueued a run. */
  asked?: string
  /** The newest ask, or the mark of a run that changed the index; the run that read or wrote it clears it once the tag is revalidated. */
  wanted?: WantedIndex
}

export interface SearchBlob {
  put(pathname: string, body: Uint8Array<ArrayBuffer>, options: { contentType: string }): Promise<unknown>
  get(pathname: string): Promise<Blob | undefined>
  head(pathname: string): Promise<unknown>
  serve(event: HamurEvent, pathname: string, options: { cacheControl: string }): Promise<Response>
  delete(pathnames: string[]): Promise<void>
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
  /** `blocksFingerprint` of `#hamur/cms/blocks`: an index built with other blocks is asked for again. */
  blocksFingerprint: string
  /** Logs an entry whose text cannot be read, which the index is built without. */
  leaveOut: LeaveOut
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
/** How old an ask no run answered is when a sweep asks again: its run was killed, failed or gave up. */
export const WANTED_AFTER_MS = 300_000
/** The most runs one sweep asks for. */
export const HEAL_MAX = 100
/** The states a sweep reads at once. */
export const SCAN_BATCH = 50
/** The `data` key of the last site and collection a sweep got to, when it left some for the next. */
const SWEPT_KEY = "cms:due:search"
/** The lease of the lock a change of a state holds, in seconds, and how often one waits for it. */
const CHANGE_LEASE = 30
const CHANGE_RETRY_MS = 100
/** How long an ask waits for that lock. */
const ASK_PATIENCE_MS = 5000
const WITHDRAWN = "; the previous index is withdrawn, as it holds a page that is no longer readable"

const part = (value: string) => encodeURIComponent(value)
const stateKey = ({ tenant, collection }: SearchRun) => `cms:search:${part(tenant)}:${part(collection)}`
const lockKey = ({ tenant, collection }: SearchRun) => `cms:search-state:${part(tenant)}:${part(collection)}`
const nameOf = ({ tenant, collection }: SearchRun) =>
  `cms search index of ${JSON.stringify(collection)} for site ${JSON.stringify(tenant)}`

const want = (): WantedIndex => ({ id: crypto.randomUUID(), at: new Date().toISOString() })
const memberOf = ({ id, locale }: { id: string; locale?: unknown }) => [id, typeof locale === "string" ? locale : ""]
const since = (at: string): number => Date.now() - Date.parse(at)
const sameFingerprint = (a: IndexFingerprint | undefined, b: IndexFingerprint): boolean =>
  a?.access === b.access && a.files === b.files && a.format === b.format && a.blocks === b.blocks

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
  blocksFingerprint,
  leaveOut,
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
  /** The `[id, locale]` of each entry the index holds, sorted; never served. */
  const listOf = ({ tenant, collection }: SearchRun, hash: string) =>
    tenantBlobPath(tenant, "search", collection, `${hash}.entries.json`)

  /**
   * One change of a state under a lock of its own. `change` answers the next state from the one stored now and does no slow work, so
   * the lease cannot end under it. `false` when the lock was not free within `patience` milliseconds.
   */
  async function changeState(
    run: SearchRun,
    patience: number,
    change: (state: SearchState) => SearchState | undefined,
  ): Promise<boolean> {
    const until = Date.now() + patience
    for (;;) {
      const leaseEnd = Date.now() + CHANGE_LEASE * 1000
      const outcome = await withLock(
        lockKey(run),
        async () => {
          const state = await stateOf(run)
          if (Date.now() >= leaseEnd) return false
          const next = change(state)
          if (next) await states().setItem(stateKey(run), next)
          return true
        },
        { ttl: CHANGE_LEASE },
      )
      const done = outcome.ran && outcome.value
      if (done || Date.now() >= until) return done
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
    return { access: accessFingerprint, files: await hashed, format: SEARCH_FORMAT, blocks: blocksFingerprint }
  }

  /** The hash of the state's index, unless other access rules than the build's chose its pages. */
  const currentHash = ({ hash, built }: SearchState): string | undefined =>
    built?.access === accessFingerprint ? hash : undefined

  /** Whether a replaced index is in its hour: one past it, or that a sweep deletes, is served no more, whatever it holds. */
  const isServed = ({ served, at, deleting }: ReplacedIndex): boolean =>
    served && !deleting && since(at) < KEEP_REPLACED_MS

  const servable = (state: SearchState, hash: string): boolean =>
    currentHash(state) === hash ||
    (state.replaced ?? []).some((old) => old.hash === hash && old.access === accessFingerprint && isServed(old))

  /** Whether an index a visitor may fetch, the state's own or a replaced one, holds an entry `members` does not; an entry list that cannot be read counts as one that does. */
  async function dropsEntry(run: SearchRun, state: SearchState, members: readonly string[][]): Promise<boolean> {
    const kept = new Set(members.map((member) => JSON.stringify(member)))
    const served = (state.replaced ?? []).filter(isServed).map(({ hash }) => hash)
    const drops = await Promise.all(
      [...(state.hash === undefined ? [] : [state.hash]), ...served].map(async (hash) => {
        try {
          const list = await blob().get(listOf(run, hash))
          return (JSON.parse(await list!.text()) as string[][]).some((member) => !kept.has(JSON.stringify(member)))
        } catch {
          return true
        }
      }),
    )
    return drops.includes(true)
  }

  async function build(run: SearchRun, answers: string, leaseEnd: number, log: Log): Promise<void> {
    const { tenant, collection } = run
    const named = nameOf(run)
    const open = (await entries(tenant, collection)).filter((entry) => {
      const path = pathOf(entry)
      return path !== undefined && isOpen(path)
    })
    const failed = new Map<ContentEntry, unknown>()
    const bytes = new TextEncoder().encode(
      JSON.stringify(searchIndexOf(open, (entry, error) => void failed.set(entry, error))),
    )
    for (const [{ id }, error] of failed)
      await leaveOut({ tenant, collection, id }, `the search index of ${JSON.stringify(collection)}`, error)
    const members = open
      .filter((entry) => !failed.has(entry) && Array.isArray((entry as { body?: unknown }).body))
      .map(memberOf)
      .sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1))
    const built = await fingerprintOf(collection)
    const hash = await sha256Hex(bytes)
    const before = await stateOf(run)
    const dropped = await dropsEntry(run, before, members)
    const tooLarge = bytes.length > maxBytes
    const store = async () => {
      const type = { contentType: "application/json" }
      await blob().put(listOf(run, hash), new TextEncoder().encode(JSON.stringify(members)), type)
      await blob().put(fileOf(run, hash), bytes, type)
    }
    if (!tooLarge && before.hash !== hash) await store()
    let warning: string | undefined
    let taken = false
    let revalidate = false
    let deleting = false
    const change = (state: SearchState): SearchState | undefined => {
      if (Date.now() >= leaseEnd) {
        warning = `${named} took longer than ${LEASE} seconds; the previous index stays`
        return undefined
      }
      if (state.hash !== before.hash) {
        warning = `${named} was changed by another run while this one read its rows; the previous index stays`
        return undefined
      }
      const { hash: current, built: from, asked, wanted } = state
      const withdrawn = tooLarge && current !== undefined && (dropped || from?.access !== accessFingerprint)
      const changed = withdrawn || (!tooLarge && (current !== hash || from?.access !== built.access))
      // An ask this run answers may be one a run left after it changed the state and before it revalidated the tag.
      revalidate = changed || wanted?.id === answers
      const mark = wanted ?? (changed ? { id: answers, at: new Date().toISOString() } : undefined)
      // Any earlier file may hold an entry that left, so all of them end.
      const ended = dropped || withdrawn
      const replaced = (state.replaced ?? []).map((old) => (ended ? { ...old, served: false } : old))
      if (current !== undefined && (withdrawn || (!tooLarge && current !== hash)))
        replaced.push({ hash: current, at: new Date().toISOString(), access: from?.access ?? "", served: !ended })
      const old = tooLarge ? replaced : replaced.filter((one) => one.hash !== hash || one.deleting)
      deleting = !tooLarge && old.some((one) => one.hash === hash)
      const kept = {
        ...(asked === undefined ? {} : { asked }),
        ...(mark ? { wanted: mark } : {}),
        ...(old.length ? { replaced: old } : {}),
      }
      taken = !tooLarge
      if (taken) return { ...kept, hash, built }
      const gone = withdrawn || (current === undefined && state.message?.endsWith(WITHDRAWN) === true)
      const message = `${named} is ${sizeText(bytes.length, Math.ceil)}, over cms.search.maxBytes (${sizeText(maxBytes, Math.round)})${gone ? WITHDRAWN : "; the previous index stays"}`
      warning = message
      return {
        ...kept,
        ...(withdrawn || current === undefined ? {} : { hash: current }),
        ...(withdrawn || !from ? {} : { built: from }),
        refused: { ...built, maxBytes },
        message,
      }
    }
    if (!(await changeState(run, CHANGE_LEASE * 1000, change)))
      warning = `${named} could not be stored, as another change of it holds its lock; the previous index stays`
    if (warning !== undefined) log.warn(warning)
    // The entry list of an index that stays as it was may name an entry that left.
    if (taken && dropped && before.hash === hash) await store()
    if (!revalidate) return
    // A sweep may have deleted the file of a hash that comes back after this run stored it.
    if (!tooLarge && !(await blob().head(fileOf(run, hash)))) await store()
    await revalidateTag(collectionTag(tenant, collection), { mode: "expire" })
    if (deleting) return
    await changeState(run, CHANGE_LEASE * 1000, ({ wanted, ...state }) => (wanted?.id === answers ? state : undefined))
  }

  /**
   * Marks the files a state lists as replaced for long enough as `deleting`, deletes them outside the state's lock, then takes them from
   * the state. What a sweep left marked, as it was killed or found the lock held, the next one deletes again, the state's own file too.
   */
  async function deleteReplaced(run: SearchRun, state: SearchState, until: number, log: SweepLog): Promise<void> {
    const isOver = ({ hash, at, deleting }: ReplacedIndex, current: string | undefined) =>
      deleting || (hash !== current && since(at) >= KEEP_REPLACED_MS)
    if (Date.now() >= until || !state.replaced?.some((old) => isOver(old, state.hash))) return
    const over = new Set<string>()
    const marked = await changeState(run, ASK_PATIENCE_MS, (now) => {
      const replaced = (now.replaced ?? []).map((old): ReplacedIndex => {
        if (!isOver(old, now.hash)) return old
        over.add(old.hash)
        return { ...old, deleting: true }
      })
      return over.size ? { ...now, replaced } : undefined
    })
    if (!marked) return
    const deleted = new Set<string>()
    for (const hash of over) {
      if (Date.now() >= until) break
      const path = fileOf(run, hash)
      try {
        await blob().delete([path, listOf(run, hash)])
        deleted.add(hash)
      } catch (error) {
        log.error(error, `cms: the replaced search index file ${JSON.stringify(path)} could not be deleted`)
      }
    }
    if (!deleted.size) return
    let withdrew = false
    await changeState(run, ASK_PATIENCE_MS, ({ replaced = [], ...now }) => {
      const kept = replaced.filter(({ hash }) => !deleted.has(hash))
      const rest = { ...now, ...(kept.length ? { replaced: kept } : {}) }
      if (now.hash === undefined || !deleted.has(now.hash)) return rest
      // A run took this hash again while its file was deleted.
      const { hash: _hash, built: _built, ...withdrawn } = rest
      withdrew = true
      return { ...withdrawn, wanted: want() }
    })
    if (withdrew) await revalidateTag(collectionTag(run.tenant, run.collection), { mode: "expire" })
  }

  const isWaiting = ({ asked }: SearchState) => asked !== undefined && since(asked) < HEAL_WAIT_MS
  /** The last ask is one no run answered. */
  const isLate = (state: SearchState) =>
    state.wanted !== undefined && since(state.wanted.at) >= WANTED_AFTER_MS && !isWaiting(state)
  /** The index is missing or was built or refused under anything else than `built` and the build's limit. */
  const isOutdated = (state: SearchState, built: IndexFingerprint) =>
    !isWaiting(state) &&
    !(state.message === undefined
      ? sameFingerprint(state.built, built)
      : sameFingerprint(state.refused, built) && state.refused?.maxBytes === maxBytes)

  /** The sites and collections in one order, from the one after the last sweep's last, so each gets its turn. */
  async function sweepOrder(): Promise<{ runs: SearchRun[]; last: SearchRun | null | undefined }> {
    const names = [...collections].sort()
    const runs = [...(await tenants())].sort().flatMap((tenant) => names.map((collection) => ({ tenant, collection })))
    const last = await states().getItem<SearchRun>(SWEPT_KEY)
    const next = last
      ? runs.findIndex(
          ({ tenant, collection }) => tenant > last.tenant || (tenant === last.tenant && collection > last.collection),
        )
      : 0
    return { runs: next > 0 ? [...runs.slice(next), ...runs.slice(0, next)] : runs, last }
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
     * Builds the index of one collection of a tenant, once for a burst: a run that finds the lock held does nothing, and the run that
     * holds it enqueues one more when an ask came after it read the rows. The ask of a run that fails stays for `sweep`.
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
      let began = false
      let answers: string = crypto.randomUUID()
      try {
        await withLock(
          stateKey(run),
          async () => {
            const leaseEnd = Date.now() + LEASE * 1000
            await wait(BURST_MS, signal)
            answers = (await stateOf(run)).wanted?.id ?? answers
            began = true
            await build(run, answers, leaseEnd, log)
          },
          { ttl: LEASE },
        )
      } finally {
        if (began) {
          const { wanted } = await stateOf(run)
          if (wanted && wanted.id !== answers) await enqueue(run)
        }
      }
    },
    /** Marks a collection that has an index as wanted, then enqueues a run; nothing for any other. */
    async ask(tenant: string, collection: string): Promise<void> {
      if (!collections.includes(collection)) return
      const run = { tenant, collection }
      const wanted = want()
      if (!(await changeState(run, ASK_PATIENCE_MS, (state) => ({ ...state, wanted }))))
        throw createError({
          status: 503,
          message: `${nameOf(run)} could not be marked as wanted, as another change of it holds its lock`,
        })
      await enqueue(run)
    },
    /** What `answer` serves at `path`, a path below `app.baseURL`, for the redirects, which hide no output of the site. */
    at(path: string): string | undefined {
      return collections.length && path.startsWith(FOLDER) ? "a search index" : undefined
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
    /** `DbStore.searchIndex`: what reads the stored index of the collection of `grant`, an empty one for a site that has none to serve. */
    reader({ collection, only }: ReadGrant): ((event: HamurEvent) => Promise<SearchIndex>) | undefined {
      if (only !== undefined || !collections.includes(collection)) return undefined
      return async (event) => {
        refusePrerender(collection, { event, prerender: import.meta.prerender === true || isPrerender(event.request) })
        const [[run, state]] = (await readFor(event, [collection])) as [[SearchRun, SearchState]]
        const hash = currentHash(state)
        return hash === undefined ? searchIndexOf([]) : load(fileOf(run, hash))
      }
    },
    /**
     * The search steps of `cms:due`, until the time `until`: asks `cms:search` for every index whose last ask no run answered, then for
     * those missing or built from other file entries, blocks, access rules or format than the build's, or refused under another limit, and
     * deletes the replaced files whose time is over. It reads the states for half its time at most; what it did not get to comes first
     * in the next sweep.
     */
    async sweep({ until, log }: { until: number; log: SweepLog }): Promise<void> {
      if (!collections.length || Date.now() >= until) return
      const failed = ({ tenant, collection }: SearchRun, error: unknown) =>
        log.error(
          error,
          `cms: the search index of ${JSON.stringify(collection)} for site ${JSON.stringify(tenant)} could not be asked for`,
        )
      const { runs, last } = await sweepOrder()
      const late: SearchRun[] = []
      const outdated: SearchRun[] = []
      const over: Array<[SearchRun, SearchState]> = []
      const scanUntil = Date.now() + (until - Date.now()) / 2
      let read = 0
      while (read < runs.length && Date.now() < scanUntil) {
        const batch = runs.slice(read, read + SCAN_BATCH)
        const found = await Promise.all(
          batch.map(async (run) => {
            try {
              const state = await stateOf(run)
              return { run, state, outdated: isOutdated(state, await fingerprintOf(run.collection)) }
            } catch (error) {
              failed(run, error)
              return undefined
            }
          }),
        )
        for (const one of found) {
          if (!one) continue
          if (isLate(one.state)) late.push(one.run)
          else if (one.outdated) outdated.push(one.run)
          if (one.state.replaced?.length) over.push([one.run, one.state])
        }
        read += batch.length
      }
      let stopped = read < runs.length ? runs[read - 1] : undefined
      let healed = 0
      let asked: SearchRun | undefined
      for (const run of [...late, ...outdated]) {
        if (healed >= HEAL_MAX || Date.now() >= until) {
          stopped = asked ?? last ?? undefined
          break
        }
        try {
          const built = await fingerprintOf(run.collection)
          let due = false
          await changeState(run, 0, (now) => {
            due = isLate(now) || isOutdated(now, built)
            return due ? { ...now, asked: new Date().toISOString() } : undefined
          })
          if (due) {
            healed++
            await enqueue(run)
          }
        } catch (error) {
          failed(run, error)
        }
        asked = run
      }
      if (stopped) await states().setItem(SWEPT_KEY, stopped)
      else if (last) await states().removeItem(SWEPT_KEY)
      for (const [run, state] of over) {
        try {
          await deleteReplaced(run, state, until, log)
        } catch (error) {
          failed(run, error)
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
