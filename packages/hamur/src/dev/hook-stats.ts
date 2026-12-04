import type { HookWrap } from "../hooks/index.ts"

/** One hook name with how many times it was called and the milliseconds those calls took together. */
export interface HookCount {
  hook: string
  calls: number
  totalMs: number
}

export interface HookStats {
  /** Pass to `createHooks`; a call counts when it starts and its time is added when it settles, a throw included. */
  wrap: HookWrap
  /** Most time first, then by name. */
  snapshot(): HookCount[]
}

export function createHookStats(): HookStats {
  const counts = new Map<string, HookCount>()
  return {
    async wrap(name, run) {
      let count = counts.get(name)
      if (!count) counts.set(name, (count = { hook: name, calls: 0, totalMs: 0 }))
      count.calls++
      const start = performance.now()
      try {
        await run()
      } finally {
        count.totalMs += performance.now() - start
      }
    },
    snapshot() {
      return [...counts.values()]
        .map((count) => ({ ...count }))
        .sort((a, b) => b.totalMs - a.totalMs || a.hook.localeCompare(b.hook))
    },
  }
}
