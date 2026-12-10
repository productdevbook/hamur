import {
  createComponent,
  createContext,
  createEffect,
  createMemo,
  createRoot,
  getOwner,
  onCleanup,
  runWithOwner,
  untrack,
  useContext,
} from 'solid-js'
import { isServer } from '@solidjs/web'

let unbinding = 0

/**
 * The cleanup an effect returns is kept by Solid after it ran (the last disposed effect stays in
 * its owner's list): it holds one object, emptied when it runs, so it does not keep the element
 * the binding was made for. Solid 2.0.5 loses the update of a signal written while it runs.
 */
export const releasing =
  <A extends readonly unknown[]>(effect: (...args: A) => (() => void) | undefined) =>
  (...args: A) => {
    const held: { release: (() => void) | undefined } = { release: effect(...args) }
    if (!held.release) return undefined
    return () => {
      const release = held.release
      held.release = undefined
      unbinding++
      try {
        release?.()
      } finally {
        unbinding--
      }
    }
  }

/**
 * A ref that also clears `set` once its element goes: Solid calls no ref with `null`, and what a
 * closed popup's component keeps of its node keeps the popup alive. A newer element stays. Solid
 * forbids onCleanup inside a ref callback: it is registered where the ref is made, and lets go of
 * the element when it runs (Solid keeps a run cleanup in its owner's list). `refs` are the part's
 * author refs: one with a `release` runs it when the part goes (`releasedAtPartEnd`).
 */
export const releasedRef = <T>(
  set: (update: (current: T | null) => T | null) => void,
  refs?: unknown,
) => {
  let last: T | undefined
  if (getOwner())
    onCleanup(() => {
      const element = last
      last = undefined
      if (element !== undefined) set((current) => (current === element ? null : current))
      for (const ref of [refs].flat(Infinity)) (ref as { release?: () => void })?.release?.()
    })
  return (element: T) => {
    last = element
    set(() => element)
  }
}

/**
 * A ref for a signal that outlives its element's part (the portal's node): cleared when the part
 * that received the ref goes and its element is gone. The part can be disposed and made again
 * around the same element, which stays.
 */
export const releasedAtPartEnd = <T extends Element>(
  set: (update: (current: T | null) => T | null) => void,
) => {
  let made: T | undefined
  return Object.assign(
    (element: T) => {
      made = element
      set(() => element)
    },
    {
      release() {
        const element = made
        made = undefined
        queueMicrotask(() => {
          if (!element?.isConnected) set((current) => (current === element ? null : current))
        })
      },
    },
  )
}

/** A write made while a part unbinds lands in an effect right after, the newest result only. */
export const afterUnbind = <R>(write: (result: R) => void) => {
  let latest: [R] | undefined
  return (result: R) => {
    if (!unbinding && !latest) return write(result)
    if (!latest)
      runWithOwner(null, () =>
        createRoot((dispose) =>
          createEffect(
            () => 0,
            () => {
              const [next] = latest!
              latest = undefined
              write(next)
              dispose()
            },
          ),
        ),
      )
    latest = [result]
  }
}

/**
 * `compute` for a part's content memo, run again when the part's `render` changes. Only a part with a
 * `render` key when it is made follows it: reading a spread source's key tracks all of it, and a node
 * added to every part moves the order of hydration and of flushes.
 */
export const tracked = <T>(props: Record<string, any>, compute: () => T) => {
  const render =
    !isServer && untrack(() => 'render' in props)
      ? createMemo(() => props.render, { transparent: true })
      : undefined
  return () => {
    render?.()
    return compute()
  }
}

type Owner = Record<PropertyKey, unknown>

let field: PropertyKey | undefined

/** The owner's context field is private and renamed in production builds: it is the one that, copied onto a bare owner, makes a provided value visible there. */
function contextField(): PropertyKey {
  // Detached, so the probe takes none of the call site's hydration ids.
  field ??= isServer ? '_context' : runWithOwner(null, findContextField)!
  return field
}

function findContextField(): PropertyKey {
  try {
    return createRoot((dispose) => {
      const probe = createContext(0)
      let provided: Owner | null = null
      const out = createComponent(probe, {
        value: 1,
        get children() {
          provided = getOwner() as Owner | null
          return null
        },
      }) as unknown
      if (typeof out === 'function') out()
      const bare = createRoot(() => getOwner()) as unknown as Owner
      const found = Reflect.ownKeys(bare).find((key) => {
        const own = bare[key]
        if (typeof own !== 'object' || own === null || !provided || provided[key] === own)
          return false
        bare[key] = provided[key]
        const seen = runWithOwner(bare as never, () => useContext(probe))
        bare[key] = own
        return seen === 1
      })
      dispose()
      return found ?? '_context'
    })
  } catch {
    return '_context'
  }
}

/** Gives `to` the context `from` sees, for children made under one owner and rendered under another. */
export function carryContext(from: object | null, to: object | null) {
  if (!from || !to) return
  const key = contextField()
  ;(to as Owner)[key] = (from as Owner)[key]
}
