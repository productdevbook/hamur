import { searchIndex, type SearchHit, type SearchIndex } from "./search.ts"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E5384 } from "hamur/diagnostics/content/HAMUR_E5384"
import { HAMUR_E5385 } from "hamur/diagnostics/content/HAMUR_E5385"

export type SearchStatus = "idle" | "loading" | "ready" | "error"

export interface SearchOptions {
  /** The most hits returned; default `20`. */
  limit?: number
}

/** One collection's search index in the browser: loaded once, shared by every caller. */
export interface SearchCollection {
  readonly status: SearchStatus
  subscribe(listener: () => void): () => void
  /** Loads the index; a load in flight is shared, a loaded index answers at once, a failed load is tried again. */
  init(): Promise<void>
  search(query: string, options?: SearchOptions): Promise<SearchHit[]>
  /** `hamur dev`: an index loaded or loading is loaded again; an idle one stays idle. */
  reset(): void
}

const DEFAULT_LIMIT = 20

export function createSearchCollection(load: () => Promise<{ default: SearchIndex }>): SearchCollection {
  const listeners = new Set<() => void>()
  let status: SearchStatus = "idle"
  let loading: Promise<SearchIndex> | undefined
  const set = (next: SearchStatus): void => {
    status = next
    for (const listener of [...listeners]) listener()
  }
  const ensure = (): Promise<SearchIndex> => {
    if (!loading) {
      set("loading")
      const current: Promise<SearchIndex> = new Promise<{ default: SearchIndex }>((resolve) => resolve(load())).then(
        (chunk) => {
          if (loading === current) set("ready")
          return chunk.default
        },
        (error: unknown) => {
          if (loading === current) {
            loading = undefined
            set("error")
          }
          throw error
        },
      )
      loading = current
    }
    return loading
  }
  return {
    get status() {
      return status
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    async init() {
      await ensure()
    },
    reset() {
      if (!loading) return
      loading = undefined
      ensure().catch(() => {})
    },
    async search(query, { limit = DEFAULT_LIMIT } = {}) {
      if (typeof query !== "string") throw new DiagnosticError(HAMUR_E5384, { shown: JSON.stringify(query) })
      if (!Number.isSafeInteger(limit) || limit < 0) throw new DiagnosticError(HAMUR_E5385, {})
      return searchIndex(await ensure(), query, limit)
    },
  }
}
