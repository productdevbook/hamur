import {
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core'
import type { Signal } from '@angular/core'
import { createControllableState } from '@hamur/ui-core'
import type { ControllableState, ControllableStateOptions, ReactiveHost } from '@hamur/ui-core'

/**
 * Core's `ReactiveHost` for a directive: cells are signals, `schedule` runs after the next render
 * and cleanups run when the directive is destroyed. Call from an injection context.
 */
export function injectReactiveHost(): ReactiveHost {
  const injector = inject(Injector)
  const destroyRef = inject(DestroyRef)
  return {
    untrack: untracked,
    onCleanup(fn) {
      destroyRef.onDestroy(fn)
    },
    schedule(fn) {
      afterNextRender(fn, { injector })
    },
    cell(initial) {
      const value = signal(initial)
      return { get: value, set: (next) => value.set(next) }
    },
  }
}

/**
 * A controlled value reaches the part with the next change detection pass, but React renders the
 * state a discrete event set before the next event. Here the value a change handler sets counts as
 * the value until the next render, so events that arrive back to back (two clicks, a key and a
 * click) start from the value the previous one set. If the consumer does not take the change, the
 * prop wins again after that render.
 */
export function optimisticState<T>(
  host: ReactiveHost,
  state: ControllableState<T>,
): readonly [value: Signal<T>, set: (next: T) => void] {
  const pending = signal<{ value: T } | null>(null)
  let clearScheduled = false
  const value = computed(() => {
    const current = state.value
    return state.isControlled ? (pending()?.value ?? current) : current
  })
  const set = (next: T) => {
    if (!state.isControlled) {
      state.set(next)
      return
    }
    pending.set({ value: next })
    if (!clearScheduled) {
      clearScheduled = true
      host.schedule(() => {
        clearScheduled = false
        pending.set(null)
      })
    }
  }
  return [value, set]
}

/**
 * `createControllableState` as a signal and its setter, from an injection context, with
 * the arguments of upstream's controlled-state hook in order. With `optimistic`, the value a
 * change handler set counts until the next render (`optimisticState`).
 */
export function injectControllableState<T>(
  controlled: ControllableStateOptions<T>['controlled'],
  defaultValue: ControllableStateOptions<T>['default'],
  name: string,
  state?: string,
  { optimistic = false }: { optimistic?: boolean } = {},
): readonly [value: Signal<T>, set: (next: T) => void] {
  const host = injectReactiveHost()
  const controllable = createControllableState(host, {
    controlled,
    default: defaultValue,
    name,
    state,
  })
  if (optimistic) {
    return optimisticState(host, controllable)
  }
  return [computed(() => controllable.value), (next) => controllable.set(next)]
}

/** Runs after a change of `value`, with the previous value. Not called for the first value. */
export function useValueChanged<T>(value: () => T, onChange: (previous: T) => void) {
  let initialized = false
  let previous: T
  effect(() => {
    const next = value()
    untracked(() => {
      if (initialized && !Object.is(next, previous)) {
        const before = previous
        previous = next
        onChange(before)
      } else {
        initialized = true
        previous = next
      }
    })
  })
}
