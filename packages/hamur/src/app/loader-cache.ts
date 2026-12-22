import type { UrlReads } from "./url-reads.ts"

/** One route's committed loader data. */
export interface LoaderCacheEntry {
  readonly key: string
  readonly data: unknown
  readonly deps: readonly string[]
  /** `performance.now()` when the request that loaded it was sent. */
  readonly loadedAt: number
  /** The status the answer that loaded it carried, when not 200; `useRoute().status` of a navigation served from the cache. */
  readonly status?: number
  /** The history keys of the entries that showed it. */
  readonly historyKeys: Set<string>
  /** Unique per stored entry: the run of the loader that gave it. */
  readonly id: number
  /** The `id`s of the entries of the loaders above it that were on screen when it loaded; `undefined` when one of them was not stored. */
  readonly parents?: readonly number[]
  /** What the run that gave it read from the URL; its key is built from their values. */
  readonly reads?: UrlReads
}

export interface LoaderCache {
  /**
   * The entry of `key`: the latest one `historyKey` showed, else the latest one. A function gives the key each entry
   * would have for the target from its own `reads`, so entries of runs that read different parts are each compared.
   */
  get(key: string | ((reads: UrlReads | undefined) => string), historyKey?: string): LoaderCacheEntry | undefined
  /** Stores data loaded at `loadedAt`; `undefined` when the cache already holds data for `key` loaded later. */
  set(
    key: string,
    data: unknown,
    deps: readonly string[],
    loadedAt: number,
    status?: number,
    parents?: readonly number[],
    reads?: UrlReads,
  ): LoaderCacheEntry | undefined
  /** Whether `entry` is still held: not dropped, evicted or collected. */
  holds(entry: LoaderCacheEntry): boolean
  /** `entries` are now on screen under `historyKey`; an entry that leaves the screen is deleted `gcTime` ms later. */
  show(entries: Iterable<LoaderCacheEntry>, historyKey: string | undefined, gcTime: number): void
  /** Deletes every entry, or those with a dependency `test` matches. */
  drop(test?: (dependency: string) => boolean): void
  /** Replaces the dependencies of `entry`, once a `blocking = false` load that gave it settled. */
  depend(entry: LoaderCacheEntry, deps: readonly string[]): void
  /** Deletes `entry`, whose `blocking = false` load rejected. */
  forget(entry: LoaderCacheEntry): void
  readonly size: number
}

const MAX_TIMER = 2 ** 31 - 1
let ids = 0

/** `longest`: an entry shown again under another `gcTime` is kept for the longer one. */
export function createLoaderCache({
  max = 100,
  longest = false,
}: { max?: number; longest?: boolean } = {}): LoaderCache {
  const entries = new Set<LoaderCacheEntry>()
  const latest = new Map<string, LoaderCacheEntry>()
  const shown = new Map<LoaderCacheEntry, number>()
  const timers = new Map<LoaderCacheEntry, ReturnType<typeof setTimeout>>()

  function remove(entry: LoaderCacheEntry): void {
    entries.delete(entry)
    shown.delete(entry)
    const timer = timers.get(entry)
    if (timer !== undefined) clearTimeout(timer)
    timers.delete(entry)
    if (latest.get(entry.key) === entry) latest.delete(entry.key)
  }

  function collect(entry: LoaderCacheEntry, gcTime: number): void {
    if (!entries.has(entry) || timers.has(entry) || gcTime >= MAX_TIMER) return
    timers.set(
      entry,
      setTimeout(() => remove(entry), Math.max(0, gcTime)),
    )
  }

  return {
    get(key, historyKey) {
      if (typeof key === "string") {
        if (historyKey !== undefined) {
          let found: LoaderCacheEntry | undefined
          for (const entry of entries) if (entry.key === key && entry.historyKeys.has(historyKey)) found = entry
          if (found) return found
        }
        return latest.get(key)
      }
      let shownThere: LoaderCacheEntry | undefined
      let last: LoaderCacheEntry | undefined
      for (const entry of entries) {
        if (entry.key !== key(entry.reads)) continue
        if (historyKey !== undefined && entry.historyKeys.has(historyKey)) shownThere = entry
        if (latest.get(entry.key) === entry) last = entry
      }
      return shownThere ?? last
    },
    set(key, data, deps, loadedAt, status, parents, reads) {
      const previous = latest.get(key)
      if (previous && previous.loadedAt > loadedAt) return undefined
      const entry: LoaderCacheEntry = {
        key,
        data,
        deps: [...deps],
        loadedAt,
        ...(status !== undefined ? { status } : {}),
        historyKeys: new Set(),
        id: ++ids,
        ...(parents ? { parents: [...parents] } : {}),
        ...(reads ? { reads } : {}),
      }
      entries.add(entry)
      latest.set(key, entry)
      if (previous && previous.historyKeys.size === 0 && !shown.has(previous)) remove(previous)
      for (const oldest of entries) {
        if (entries.size <= max) break
        remove(oldest)
      }
      return entry
    },
    holds: (entry) => entries.has(entry),
    show(next, historyKey, gcTime) {
      const now = new Set([...next].filter((entry) => entries.has(entry)))
      for (const [entry, time] of shown) {
        if (now.has(entry)) continue
        shown.delete(entry)
        collect(entry, time)
      }
      for (const entry of now) {
        shown.set(entry, longest ? Math.max(gcTime, shown.get(entry) ?? 0) : gcTime)
        if (historyKey !== undefined) entry.historyKeys.add(historyKey)
        const timer = timers.get(entry)
        if (timer !== undefined) clearTimeout(timer)
        timers.delete(entry)
      }
    },
    drop(test) {
      for (const entry of [...entries]) if (!test || entry.deps.some(test)) remove(entry)
    },
    depend(entry, deps) {
      ;(entry as { deps: readonly string[] }).deps = [...deps]
    },
    forget: remove,
    get size() {
      return entries.size
    },
  }
}
