import type { ReadRun } from "../runtime/handler/reads.ts"

/** The reads of the dev server's renders, kept only for the paths someone watches. */
export interface DevReads {
  /** A read ended in a render of `url`. */
  add(url: string, run: ReadRun): void
  /** Collects the reads that end in renders of `path` (with `app.baseURL`) until the returned function is called, which gives the last run of each. */
  watch(path: string): () => ReadRun[]
}

const pathOf = (url: string) => new URL(url, "http://localhost").pathname

export function createDevReads(): DevReads {
  const watching = new Set<{ path: string; runs: Map<string, ReadRun> }>()
  return {
    add(url, run) {
      const path = pathOf(url)
      for (const each of watching) if (each.path === path) each.runs.set(`${run.level}\0${run.name}`, run)
    },
    watch(path) {
      const own = { path: pathOf(path), runs: new Map<string, ReadRun>() }
      watching.add(own)
      return () => {
        watching.delete(own)
        return [...own.runs.values()]
      }
    },
  }
}
