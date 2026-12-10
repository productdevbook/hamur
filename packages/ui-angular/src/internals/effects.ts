import {
  DestroyRef,
  afterRenderEffect,
  InjectionToken,
  Injector,
  effect,
  inject,
  runInInjectionContext,
  untracked,
} from '@angular/core'
import type { Signal } from '@angular/core'
import { SSR_STATE } from './ssr'

export type Getter<T> = () => T

interface Scope {
  onDestroy(callback: () => void): void
}

/** Set by `createScope`: what the code that runs in a scope registers its cleanups with. */
const SCOPE = new InjectionToken<Scope>('BaseUiScope')

/** Runs `callback` when the directive, or the scope the code runs in, is destroyed. */
export function onCleanup(callback: () => void) {
  const scope = inject(SCOPE, { optional: true })
  if (scope) {
    scope.onDestroy(callback)
  } else {
    inject(DestroyRef).onDestroy(callback)
  }
}

/** An `effect` that ends with the directive, or with the scope it is created in. */
export function scopedEffect(fn: () => void) {
  const ref = effect(fn)
  onCleanup(() => ref.destroy())
  return ref
}

/** A readable value. Read it by calling it, like any Angular signal. */
export type Readable<T> = Signal<T>

const sameDeps = (a: unknown[], b: unknown[]) =>
  a.length === b.length && a.every((value, index) => Object.is(value, b[index]))

/**
 * Runs `run` when `deps` change, with a cleanup, like a React effect. The cleanup also runs on
 * destroy. The dependencies are compared one by one, so the effect does not run again when a
 * signal it read changed but the values did not. Call from an injection context.
 *
 * Like a React effect, it does not run on the server, and a hydrating client runs it once the
 * render that hydrates is done.
 */
export function useEffectOn(
  deps: Getter<unknown[]>,
  run: () => void | (() => void) | undefined | null,
  _options: { passive?: boolean } = {},
) {
  const ssr = inject(SSR_STATE)
  if (ssr.server) {
    return
  }
  let cleanup: void | (() => void) | undefined | null
  let lastDeps: unknown[] | undefined
  let destroyed = false
  scopedEffect(() => {
    if (destroyed || ssr.hydrating()) {
      return
    }
    const next = deps()
    if (lastDeps && sameDeps(lastDeps, next)) {
      return
    }
    lastDeps = next
    untracked(() => {
      cleanup?.()
      cleanup = run()
    })
  })
  onCleanup(() => {
    destroyed = true
    const current = cleanup
    cleanup = undefined
    current?.()
  })
}

/**
 * Like `useEffectOn`, but runs after the whole application has rendered, as a React layout effect
 * runs once the commit is in the DOM: it sees the DOM every part has written. Effects run in
 * creation order and a part created earlier would otherwise run before a later part has written
 * its attributes.
 */
export function useRenderEffectOn(
  deps: Getter<unknown[]>,
  run: () => void | (() => void) | undefined | null,
) {
  if (inject(SSR_STATE).server) {
    return
  }
  let cleanup: void | (() => void) | undefined | null
  let lastDeps: unknown[] | undefined
  let destroyed = false
  afterRenderEffect({
    write: () => {
      if (destroyed) {
        return
      }
      const next = deps()
      if (lastDeps && sameDeps(lastDeps, next)) {
        return
      }
      lastDeps = next
      untracked(() => {
        cleanup?.()
        cleanup = run()
      })
    },
  })
  onCleanup(() => {
    destroyed = true
    const current = cleanup
    cleanup = undefined
    current?.()
  })
}

function sameValue(a: unknown, b: unknown) {
  if (Array.isArray(a) && Array.isArray(b)) {
    return sameDeps(a, b)
  }
  return Object.is(a, b)
}

/**
 * Calls `onChange` when `source` changes (arrays are compared item by item). With `immediate` it
 * also runs once now, during construction: inputs are not bound yet at that point, so the source
 * sees their defaults. The returned function runs before the next call and on destroy.
 */
export function watchPre<T>(
  source: Getter<T>,
  onChange: (value: T, previous: T | undefined) => void | (() => void),
  options: { immediate?: boolean } = {},
) {
  let previous: T | undefined
  let cleanup: void | (() => void)
  let first = true
  const call = (value: T) => {
    const old = previous
    previous = value
    cleanup?.()
    cleanup = untracked(() => onChange(value, old))
  }
  if (options.immediate) {
    first = false
    call(untracked(source))
  }
  scopedEffect(() => {
    const value = source()
    if (first) {
      first = false
      previous = value
      return
    }
    if (sameValue(previous, value)) {
      return
    }
    call(value)
  })
  onCleanup(() => {
    const current = cleanup
    cleanup = undefined
    current?.()
  })
}

/**
 * A lifetime inside a directive: effects, `DestroyRef` callbacks and `afterNextRender` created
 * with `run` end with `destroy()` instead of with the directive. Use for what Svelte and Vue render
 * conditionally as a component (the Dialog interactions exist only while the dialog is open).
 */
export function createScope(parent: Injector) {
  const callbacks = new Set<() => void>()
  let destroyed = false
  const destroyRef: DestroyRef = {
    get destroyed() {
      return destroyed
    },
    onDestroy(callback: () => void) {
      callbacks.add(callback)
      return () => callbacks.delete(callback)
    },
  } as DestroyRef
  const injector = Injector.create({
    parent,
    providers: [{ provide: SCOPE, useValue: destroyRef }],
  })
  return {
    injector,
    run<T>(fn: () => T): T {
      return runInInjectionContext(injector, fn)
    },
    destroy() {
      if (destroyed) {
        return
      }
      destroyed = true
      for (const callback of Array.from(callbacks)) {
        callback()
      }
      callbacks.clear()
    },
  }
}
