/** `devServer.slowWarning`: the kinds of call that warn when they run long. */
export type SlowKind = "loader" | "middleware" | "plugin" | "async data"

/** A client navigation that reached its page, for the page's `meta.instant` check. */
export interface NavigationWait {
  path: string
  ms: number
  /** The `load` file of the page, else the page file. */
  file: string | undefined
}

/** Set by the dev client entry and the dev SSR process only, so a production build holds no warning. */
export interface DevWarnings {
  /** Runs `work` and warns once when it is still running after the configured time; gives `work`'s own result back. */
  slow<T>(kind: SlowKind, name: string, where: string | undefined, work: () => T): T
  /** Called with the wait of a client navigation to a page whose `meta.instant` is `true`, which had no pending component and no prefetched data. */
  blocked?(wait: NavigationWait): void
}

let sink: DevWarnings | undefined

export function setDevWarnings(next: DevWarnings | undefined): void {
  sink = next
}

export function watchSlow<T>(kind: SlowKind, name: string, where: string | undefined, work: () => T): T {
  return sink ? sink.slow(kind, name, where, work) : work()
}

export function noteBlocked(wait: NavigationWait): void {
  sink?.blocked?.(wait)
}
