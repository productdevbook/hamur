import type { ScriptStatus } from "../types.ts"

export interface StatusStore {
  get(): ScriptStatus
  set(status: ScriptStatus): void
  subscribe(callback: (status: ScriptStatus) => void): () => void
}

/** The status of one script, which each adapter shapes as its library's reactive value. */
export function createStatus(initial: ScriptStatus): StatusStore {
  let current = initial
  const listeners = new Set<(status: ScriptStatus) => void>()
  return {
    get: () => current,
    set(status) {
      if (status === current) return
      current = status
      for (const listener of [...listeners]) listener(status)
    },
    subscribe(callback) {
      listeners.add(callback)
      return () => {
        listeners.delete(callback)
      }
    },
  }
}
