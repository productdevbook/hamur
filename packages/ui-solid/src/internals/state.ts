import { createMemo, createSignal, onCleanup, untrack } from 'solid-js'
import { createControllableState } from '@hamur/ui-core'
import type { ControllableStateOptions, ReactiveHost } from '@hamur/ui-core'

/**
 * The live state object a part hands `render`, `className`, `style` and a function child: a getter
 * per field over one memo, so `state.checked` reads the current value and tracks it. The fields
 * are those of the first value. `getStateAttributes` enumerates it for the `data-*` attributes.
 */
export function createState<State extends Record<string, any>>(read: () => State): State {
  const memo = createMemo(read)
  const state = {} as State
  for (const key of Object.keys(untrack(memo))) {
    Object.defineProperty(state, key, { enumerable: true, get: () => memo()[key] })
  }
  return state
}

/**
 * One stable object of getters over a context value that changes identity (`useSelect` of a
 * primitive's `api.context`). Functions, refs (`...Ref`) and `overrides` are constants, as they
 * were before the value was a primitive's: a control reads them in its body, where a reactive
 * read warns.
 */
export function createLive<T extends object>(read: () => T, overrides: object = {}): T {
  const first = untrack(read) as Record<string, unknown>
  const live = {}
  for (const key of Object.keys(first)) {
    const constant = key in overrides || typeof first[key] === 'function' || key.endsWith('Ref')
    Object.defineProperty(live, key, {
      enumerable: true,
      ...(constant
        ? { value: (overrides as Record<string, unknown>)[key] ?? first[key] }
        : { get: () => (read() as Record<string, unknown>)[key] }),
    })
  }
  return live as T
}

/** A part's children: a function of the part's state is called with it. */
export function withState(children: unknown, state: unknown) {
  return typeof children === 'function' && children.length ? children(state) : children
}

/**
 * Core's `ReactiveHost` for a component: cells are signals a computation may write
 * (`ownedWrite`), `schedule` runs in a microtask and cleanups run with the owner's. Call in the
 * component body.
 */
export function createReactiveHost(): ReactiveHost {
  return {
    untrack,
    onCleanup,
    schedule: (fn) => queueMicrotask(fn),
    cell(initial) {
      const [get, set] = createSignal(() => initial, { ownedWrite: true })
      return { get, set: (next) => set(() => next) }
    },
  }
}

/**
 * A controlled pair (a prop and its default) as upstream's components hold it: core's
 * `createControllableState` on the component's host, as the value and the uncontrolled setter (a
 * no-op while controlled). The value is a memo, so a read that re-runs without a change notifies
 * nothing downstream: a `useValueChanged` effect would otherwise report a change that did not
 * happen. Call in the component body.
 */
export function createControllable<T>(
  options: ControllableStateOptions<T>,
): readonly [value: () => T, set: (next: T) => void] {
  const state = createControllableState(createReactiveHost(), options)
  return [createMemo(() => state.value), (next) => state.set(next)]
}
