import type { ReadRun } from "../runtime/handler/reads.ts"

/** The reads of the dev server's `compile_route` renders, by the id of each. */
export interface DevReads {
  /** A read ended in the render `compile`. */
  add(compile: string, run: ReadRun): void
  /** Collects the reads that end in the render `compile` until the returned function is called, which gives the last run of each. */
  watch(compile: string): () => ReadRun[]
}

export function createDevReads(): DevReads {
  const watching = new Map<string, Map<string, ReadRun>>()
  return {
    add(compile, run) {
      watching.get(compile)?.set(`${run.level}\0${run.name}`, run)
    },
    watch(compile) {
      const runs = new Map<string, ReadRun>()
      watching.set(compile, runs)
      return () => {
        watching.delete(compile)
        return [...runs.values()]
      }
    },
  }
}
