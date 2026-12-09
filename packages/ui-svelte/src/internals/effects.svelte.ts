import { untrack } from 'svelte'
import { BROWSER } from 'esm-env'

export type Getter<T> = () => T

/** A readable value, read as `.value` like the other adapters' refs. */
export interface Readable<T> {
  readonly value: T
}

const sameDeps = (a: unknown[], b: unknown[]) =>
  a.length === b.length && a.every((value, index) => Object.is(value, b[index]))

/**
 * Runs `effect` after the DOM updates when `deps` change, with a cleanup, like a React effect.
 * The cleanup also runs on unmount.
 */
export function useEffectOn(
  deps: Getter<unknown[]>,
  effect: () => void | (() => void) | undefined | null,
  _options: { passive?: boolean } = {},
) {
  let cleanup: void | (() => void) | undefined | null
  let lastDeps: unknown[] | undefined
  $effect(() => {
    const next = deps()
    if (lastDeps && sameDeps(lastDeps, next)) {
      return
    }
    lastDeps = next
    untrack(() => {
      cleanup?.()
      cleanup = effect()
    })
  })
  $effect(() => () => {
    cleanup?.()
    cleanup = undefined
  })
}

/**
 * `$effect.pre` that also runs once on the server. On the client a pre effect runs during setup,
 * so the first render (and the hydration of server markup) sees what it set; the server never
 * runs effects, so without this the server markup would lack it. The server run is untracked and
 * its cleanup is not kept: a server render does not update.
 */
export function preEffect(effect: () => void | (() => void)) {
  if (!BROWSER) {
    untrack(effect)
    return
  }
  $effect.pre(effect)
}

/**
 * Calls `onChange` before the DOM updates when `source` changes, like a synchronous watcher. With
 * `immediate`, it also runs once during setup; with `server` as well, that run also happens on the
 * server (see `preEffect`), for a watcher whose first run sets what the first render shows. The
 * returned function runs before the next call.
 */
export function watchPre<T>(
  source: Getter<T>,
  onChange: (value: T, previous: T | undefined) => void | (() => void),
  options: { immediate?: boolean; server?: boolean } = {},
) {
  let previous: T | undefined
  let first = true
  const run = () => {
    const value = source()
    const old = previous
    previous = value
    if (first) {
      first = false
      if (!options.immediate) {
        return undefined
      }
    }
    return untrack(() => onChange(value, old))
  }
  if (options.server && options.immediate) {
    preEffect(run)
  } else {
    $effect.pre(run)
  }
}

/**
 * Calls `onChange` before the DOM updates when one of `deps` changes (compared with `Object.is`),
 * like a pre-flush watcher of a list of sources. Not called for the initial values.
 */
export function watchPreOn(deps: Getter<unknown[]>, onChange: () => void) {
  let lastDeps: unknown[] | undefined
  $effect.pre(() => {
    const next = deps()
    if (!lastDeps) {
      lastDeps = next
      return
    }
    if (sameDeps(lastDeps, next)) {
      return
    }
    lastDeps = next
    untrack(onChange)
  })
}
