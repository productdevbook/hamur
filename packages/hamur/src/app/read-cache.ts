/** The value of one read. */
export interface ReadCacheEntry {
  readonly key: string
  readonly data: unknown
  /** `performance.now()` when its request was sent. */
  readonly loadedAt: number
  /** The status its answer carried, when not 200; `useRoute().status` of a navigation served from the cache. */
  readonly status?: number
  /** The history keys of the entries that showed it. */
  readonly historyKeys: Set<string>
}

export interface ReadCache {
  /** The entry of `key`: the latest one `historyKey` showed, else the latest one. */
  get(key: string, historyKey?: string): ReadCacheEntry | undefined
  /** Stores a value loaded at `loadedAt`; `undefined` when the cache already holds one of `key` loaded later. */
  set(key: string, data: unknown, loadedAt: number, status?: number): ReadCacheEntry | undefined
  /** `entries` are now on screen under `historyKey`; an entry that leaves the screen is deleted `gcTime` ms later, the longest it was shown under. */
  show(entries: Iterable<ReadCacheEntry>, historyKey: string | undefined, gcTime: number): void
  /** Deletes every entry, or those whose key `test` matches. */
  drop(test?: (key: string) => boolean): void
  readonly size: number
}

export const READ_CACHE_LIMIT = 100
const MAX_TIMER = 2 ** 31 - 1

export function createReadCache({ max = READ_CACHE_LIMIT }: { max?: number } = {}): ReadCache {
  const entries = new Set<ReadCacheEntry>()
  const latest = new Map<string, ReadCacheEntry>()
  const shown = new Map<ReadCacheEntry, number>()
  const timers = new Map<ReadCacheEntry, ReturnType<typeof setTimeout>>()

  function remove(entry: ReadCacheEntry): void {
    entries.delete(entry)
    shown.delete(entry)
    const timer = timers.get(entry)
    if (timer !== undefined) clearTimeout(timer)
    timers.delete(entry)
    if (latest.get(entry.key) === entry) latest.delete(entry.key)
  }

  function collect(entry: ReadCacheEntry, gcTime: number): void {
    if (!entries.has(entry) || timers.has(entry) || gcTime >= MAX_TIMER) return
    timers.set(
      entry,
      setTimeout(() => remove(entry), Math.max(0, gcTime)),
    )
  }

  return {
    get(key, historyKey) {
      if (historyKey !== undefined) {
        let found: ReadCacheEntry | undefined
        for (const entry of entries) if (entry.key === key && entry.historyKeys.has(historyKey)) found = entry
        if (found) return found
      }
      return latest.get(key)
    },
    set(key, data, loadedAt, status) {
      const previous = latest.get(key)
      if (previous && previous.loadedAt > loadedAt) return undefined
      const entry: ReadCacheEntry = {
        key,
        data,
        loadedAt,
        ...(status !== undefined ? { status } : {}),
        historyKeys: new Set(),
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
    show(next, historyKey, gcTime) {
      const now = new Set([...next].filter((entry) => entries.has(entry)))
      for (const [entry, time] of shown) {
        if (now.has(entry)) continue
        shown.delete(entry)
        collect(entry, time)
      }
      for (const entry of now) {
        shown.set(entry, Math.max(gcTime, shown.get(entry) ?? 0))
        if (historyKey !== undefined) entry.historyKeys.add(historyKey)
        const timer = timers.get(entry)
        if (timer !== undefined) clearTimeout(timer)
        timers.delete(entry)
      }
    },
    drop(test) {
      for (const entry of [...entries]) if (!test || test(entry.key)) remove(entry)
    },
    get size() {
      return entries.size
    },
  }
}
