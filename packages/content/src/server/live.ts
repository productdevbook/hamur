/// <reference path="../env.d.ts" />
import collections, { names } from "#hamur/content/live"
import type { MdRoot } from "hamur/markdown"
import { useLogger, useStorage } from "hamur/server"
import type { LiveCollectionFilter, LiveCollectionItem, LiveCollectionName, LiveEntryFilter } from "../index.ts"
import { createLiveContent } from "../runtime/live.ts"
import type { LiveCollectionResult, LiveEntryResult } from "../types.ts"

const hasMarkdown = typeof (globalThis as { Bun?: { markdown?: unknown } }).Bun?.markdown !== "undefined"

const live = createLiveContent({
  collections,
  names,
  storage: () => {
    const cache = useStorage("cache")
    return {
      getItem: (key) => cache.getItem(key),
      setItem: (key, value, options) => cache.setItem(key, value, options),
      removeItem: (key) => cache.removeItem(key),
      clear: (prefix) => cache.clear(prefix),
    }
  },
  warn: (message) => useLogger().child({ name: "content" }).warn(message),
  ...(hasMarkdown
    ? {
        parseMarkdown: async (source: string): Promise<MdRoot> =>
          (await (await import("hamur/markdown")).parseMarkdown(source)).ast,
      }
    : {}),
})

/** Runs the collection's `loadCollection(filter)` now, or reuses a result cached for its `cacheHint.maxAge`. */
export function getLiveCollection<N extends LiveCollectionName>(
  name: N,
  filter?: LiveCollectionFilter<N>,
): Promise<LiveCollectionResult<LiveCollectionItem<N>>> {
  return live.getLiveCollection(name, filter) as Promise<LiveCollectionResult<LiveCollectionItem<N>>>
}

/** Runs the collection's `loadEntry(filter)` now, or reuses a result cached for its `cacheHint.maxAge`. */
export function getLiveEntry<N extends LiveCollectionName>(
  name: N,
  filter: LiveEntryFilter<N>,
): Promise<LiveEntryResult<LiveCollectionItem<N>>> {
  return live.getLiveEntry(name, filter) as Promise<LiveEntryResult<LiveCollectionItem<N>>>
}

/** Drops the cached live results of `collections` (default every live collection); a load running now stores nothing. */
export function refreshContent(options?: { collections?: string[] }): Promise<void> {
  return live.refreshContent(options)
}
