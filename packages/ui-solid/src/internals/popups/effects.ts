import { createEffect, createMemo, createRenderEffect, untrack } from 'solid-js'

export type Getter<T> = () => T

const sameDeps = (a: unknown[], b: unknown[]) =>
  a.length === b.length && a.every((value, index) => Object.is(value, b[index]))

/** `Object.is`, or the same entries for two arrays or two plain objects. */
function shallowEqual(a: unknown, b: unknown) {
  if (Object.is(a, b)) {
    return true
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    return sameDeps(a, b)
  }
  if (
    a != null &&
    b != null &&
    typeof a === 'object' &&
    typeof b === 'object' &&
    Object.getPrototypeOf(a) === Object.prototype &&
    Object.getPrototypeOf(b) === Object.prototype
  ) {
    const keys = Object.keys(a)
    return (
      keys.length === Object.keys(b).length &&
      keys.every((key) =>
        Object.is((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]),
      )
    )
  }
  return false
}

/**
 * Runs `effect` after the DOM updates when one of `deps` changes (compared with `Object.is`), with
 * a cleanup that runs before the next run and when the owner is disposed, like a React effect.
 * Solid's effect re-runs its apply (and the cleanup) whenever its compute re-runs, so the compute
 * reads a memo that holds the list and answers an equal list with the same value. The apply is
 * untracked: it may read signals.
 */
export function createEffectOn(
  deps: Getter<unknown[]>,
  effect: () => void | (() => void) | undefined | null,
) {
  const changed = createMemo(deps, { equals: sameDeps })
  createEffect(changed, () => {
    const cleanup = untrack(effect)
    // The cleanup runs outside the apply, so it is untracked as well.
    return typeof cleanup === 'function' ? () => untrack(cleanup) : undefined
  })
}

/**
 * `createEffectOn` for an effect that writes what it reads (a popup root syncing the store, as
 * upstream's layout effects do). `settled` gives the inputs as they are now, in the order of
 * `deps`, read at once (`store.select`, not a memo, which is stale until Solid flushes); it is
 * called before and after each run. The run then repeats only for inputs it did not produce: an
 * input that changed during the run is its own write, and the run that write would cause sees
 * what the last run left and does nothing. Solid's attribution engine reports such a run
 * (`EFFECT_WRITES_OWN_SOURCE`).
 */
export function createSettledEffectOn(
  deps: Getter<unknown[]>,
  effect: () => void | (() => void) | undefined | null,
  settled: Getter<unknown[]>,
) {
  // The inputs the last run saw, or left behind: a change is measured from them.
  let baseline: unknown[] | undefined
  const changed = createMemo<unknown[]>(
    (previous) => {
      const next = deps()
      if (previous !== undefined && baseline !== undefined && sameDeps(next, baseline)) {
        return previous
      }
      baseline = next
      return next
    },
    { equals: Object.is },
  )
  createEffect(changed, (seen) => {
    const before = untrack(settled)
    const cleanup = untrack(effect)
    const after = untrack(settled)
    // Only what changed during the run is its own write. Another write earlier in the same flush
    // is in the store already, but not yet in what this run saw: it still makes a run.
    baseline = seen.map((value, index) =>
      Object.is(before[index], after[index]) ? value : after[index],
    )
    return typeof cleanup === 'function' ? () => untrack(cleanup) : undefined
  })
}

/**
 * Calls `onChange` before the DOM updates when `source` changes, like a synchronous watcher: a
 * render effect, so its apply runs while the tree is created (an `immediate` watcher) and before
 * the effects of the same update. Only a changed value calls it (arrays and plain objects are
 * compared by their entries): a render effect would otherwise run again whenever anything it
 * reads is invalidated. The function it returns runs before the next call and on disposal.
 * Without `immediate` the initial value is skipped.
 */
export function watchPre<T>(
  source: Getter<T>,
  onChange: (value: T, previous: T | undefined) => void | (() => void),
  options: { immediate?: boolean } = {},
) {
  const value = createMemo(source, { equals: shallowEqual })
  createRenderEffect(
    value,
    (next, previous) => {
      const cleanup = untrack(() => onChange(next, previous as T | undefined))
      return typeof cleanup === 'function' ? cleanup : undefined
    },
    { defer: !options.immediate },
  )
}
