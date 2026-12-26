export type PublicPatch = readonly [readonly string[], unknown]

export const EDIT_FAILED = "The server process did not start with the edited runtime config; the terminal says why"

/** The edits in order, and their version. */
export interface PatchSnapshot {
  version: number
  entries: PublicPatch[]
  /** Set once an edit in it was rolled back: a generation that started with it may not serve. */
  rolledBack?: true
}

export interface PublicPatches {
  /** What a generation spawned now starts with; each change of the edits makes a new one. */
  snapshot(): PatchSnapshot
  /** Sets `value` at `path` below `runtimeConfig.public`; resolves once a generation with it serves, else rolls it back and rejects. */
  edit(path: readonly string[], value: unknown): Promise<void>
  /** Drops every edit, the same way. */
  reset(): Promise<void>
}

interface Pending {
  apply(): void
  resolve(): void
  reject(error: Error): void
}

/**
 * The devtools edits of `runtimeConfig.public` in `hamur dev`. One rebuild at a time; edits made while one runs go
 * into the next together. `served()` is the version the serving generation started with, so a newer generation that holds
 * an edit counts as its success.
 */
export function createPublicPatches(rebuild: () => Promise<unknown>, served: () => number | undefined): PublicPatches {
  let patches = new Map<string, PublicPatch>()
  let snapshot: PatchSnapshot = { version: 0, entries: [] }
  let batch: Pending[] = []
  let chain = Promise.resolve()

  const changed = (): PatchSnapshot => (snapshot = { version: snapshot.version + 1, entries: [...patches.values()] })

  async function flush(): Promise<void> {
    const taken = batch
    batch = []
    const before = new Map(patches)
    for (const pending of taken) pending.apply()
    const target = changed()
    await rebuild().catch(() => {})
    if ((served() ?? -1) >= target.version) {
      for (const pending of taken) pending.resolve()
      return
    }
    target.rolledBack = true
    patches = before
    changed()
    for (const pending of taken) pending.reject(new Error(EDIT_FAILED))
  }

  const enqueue = (apply: () => void) =>
    new Promise<void>((resolve, reject) => {
      batch.push({ apply, resolve, reject })
      if (batch.length === 1) chain = chain.then(flush)
    })

  return {
    snapshot: () => snapshot,
    edit(path, value) {
      return enqueue(() => {
        const key = JSON.stringify(path)
        patches.delete(key)
        patches.set(key, [[...path], value])
      })
    },
    reset() {
      if (!patches.size && !batch.length) return Promise.resolve()
      return enqueue(() => patches.clear())
    },
  }
}
