export type PublicPatch = readonly [readonly string[], unknown]

export const EDIT_FAILED = "The server process did not start with the edited runtime config; the terminal says why"

export interface PublicPatches {
  /** What a generation spawned now starts with: the edits in order and their version. */
  snapshot(): { version: number; entries: PublicPatch[] }
  /** Sets `value` at `path` below `runtimeConfig.public`; resolves once a generation with it serves, else rolls it back and rejects. */
  edit(path: readonly string[], value: unknown): Promise<void>
  /** Drops every edit, the same way. */
  reset(): Promise<void>
}

interface Pending {
  apply(): () => void
  resolve(): void
  reject(error: Error): void
}

/**
 * The devtools edits of `runtimeConfig.public` in `hamur dev`. One rebuild at a time; edits made while one runs go
 * into the next together. `served()` is the version the serving generation started with, so a newer generation that holds
 * an edit counts as its success.
 */
export function createPublicPatches(rebuild: () => Promise<unknown>, served: () => number | undefined): PublicPatches {
  const patches = new Map<string, PublicPatch>()
  let version = 0
  let batch: Pending[] = []
  let chain = Promise.resolve()

  async function flush(): Promise<void> {
    const taken = batch
    batch = []
    const undos = taken.map((pending) => pending.apply())
    const target = ++version
    await rebuild().catch(() => {})
    if ((served() ?? -1) >= target) {
      for (const pending of taken) pending.resolve()
      return
    }
    for (const undo of undos.reverse()) undo()
    version++
    for (const pending of taken) pending.reject(new Error(EDIT_FAILED))
  }

  const enqueue = (apply: () => () => void) =>
    new Promise<void>((resolve, reject) => {
      batch.push({ apply, resolve, reject })
      if (batch.length === 1) chain = chain.then(flush)
    })

  return {
    snapshot: () => ({ version, entries: [...patches.values()] }),
    edit(path, value) {
      return enqueue(() => {
        const key = JSON.stringify(path)
        const before = patches.get(key)
        patches.delete(key)
        patches.set(key, [[...path], value])
        return () => {
          patches.delete(key)
          if (before) patches.set(key, before)
        }
      })
    },
    reset() {
      if (!patches.size && !batch.length) return Promise.resolve()
      return enqueue(() => {
        const before = [...patches]
        patches.clear()
        return () => {
          patches.clear()
          for (const [key, patch] of before) patches.set(key, patch)
        }
      })
    },
  }
}
