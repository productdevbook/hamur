export interface Rebuilds {
  /** Asks for a rebuild: waits `debounceMs` after the last call, then runs once; a call while a run is going queues exactly one more. */
  trigger(): void
  /** Resolves when no run is going and none is queued or waiting. */
  idle(): Promise<void>
  stop(): void
}

export function rebuilds(run: () => Promise<void>, debounceMs = 100): Rebuilds {
  let timer: ReturnType<typeof setTimeout> | undefined
  let current: Promise<void> | undefined
  let queued = false

  async function start(): Promise<void> {
    do {
      queued = false
      await run()
    } while (queued)
    current = undefined
  }

  return {
    trigger() {
      clearTimeout(timer)
      timer = setTimeout(() => {
        timer = undefined
        if (current) queued = true
        else current = start()
      }, debounceMs)
    },
    async idle() {
      while (timer || current) await (current ?? new Promise((done) => setTimeout(done, debounceMs)))
    },
    stop() {
      clearTimeout(timer)
      timer = undefined
      queued = false
    },
  }
}
