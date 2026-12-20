let currentNote: ((key: string) => void) | undefined

/** Runs the synchronous part of a `load`, whose `noteDependency` calls go to `note`. */
export function noting<T>(note: (key: string) => void, run: () => T): T {
  const outer = currentNote
  currentNote = note
  try {
    return run()
  } finally {
    currentNote = outer
  }
}

/**
 * Records `key` as a dependency of the `load` whose synchronous part is running, as `ctx.depends(key)` would,
 * for code that has no `ctx` (a module's query helper); after the load's first `await`, or outside a load, it does nothing.
 */
export function noteDependency(key: string): void {
  currentNote?.(String(key))
}
