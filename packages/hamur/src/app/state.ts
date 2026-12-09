import { DiagnosticError } from "../shared/diagnostic-link.ts"
export interface State {
  has(key: string): boolean
  get<T = unknown>(key: string): T | undefined
  set(key: string, value: unknown): void
  /** Same key, same value: `init` runs only while the key is missing. */
  use<T>(key: string, init?: T | (() => T)): T
  /** Sets the key to the `init` its first `use` call gave (called again for a function), or to `undefined` when none did. */
  reset(key: string): void
  subscribe(key: string, listener: (value: unknown) => void): () => void
  /** Plain object for `payload.state`; the payload serializer (shared/serialize.ts) encodes it. */
  dump(): Record<string, unknown>
}

/** The brand of the object `defineState` returns. */
export const STATE_KEY: unique symbol = Symbol.for("hamur.state")

/** A typed state key: `useState(key)` reads its `T`, and its `init` runs once, for the first reader. */
export interface StateKey<T> {
  readonly [STATE_KEY]: true
  readonly key: string
  readonly init?: () => T
}

export function defineState<T>(key: string, init: () => T): StateKey<T>
export function defineState<T>(key: string): StateKey<T | undefined>
export function defineState<T>(key: string, init?: () => T): StateKey<T> {
  return Object.freeze({ [STATE_KEY]: true as const, key, ...(init === undefined ? {} : { init }) })
}

export function isStateKey(value: unknown): value is StateKey<unknown> {
  return typeof value === "object" && value !== null && (value as Record<symbol, unknown>)[STATE_KEY] === true
}

/** `useState(key, init?)` or `useState(stateKey)`; the key is always in the call. */
export function stateArguments(args: readonly unknown[]): { key: string; init: unknown } {
  if (isStateKey(args[0])) return { key: args[0].key, init: args[0].init }
  if (typeof args[0] === "string") return { key: args[0], init: args[1] }
  throw new DiagnosticError(
    "HAMUR_E3070",
    'useState() needs a key: useState("name", init) or useState(defineState("name", init))',
  )
}

export function createState(initial?: Record<string, unknown>): State {
  const values = new Map<string, unknown>(initial ? Object.entries(initial) : [])
  const inits = new Map<string, unknown>()
  const listeners = new Map<string, Set<(value: unknown) => void>>()

  const set = (key: string, value: unknown) => {
    const had = values.has(key)
    const prev = values.get(key)
    values.set(key, value)
    if (had && Object.is(prev, value)) return
    for (const listener of [...(listeners.get(key) ?? [])]) listener(value)
  }

  return {
    has: (key) => values.has(key),
    get: (key) => values.get(key) as never,
    set,
    reset(key) {
      const init = inits.get(key)
      set(key, typeof init === "function" ? (init as () => unknown)() : init)
    },
    use(key, init) {
      if (init !== undefined && !inits.has(key)) inits.set(key, init)
      if (!values.has(key)) values.set(key, typeof init === "function" ? (init as () => unknown)() : init)
      return values.get(key) as never
    },
    subscribe(key, listener) {
      let set = listeners.get(key)
      if (!set) listeners.set(key, (set = new Set()))
      set.add(listener)
      return () => {
        set.delete(listener)
        if (!set.size) listeners.delete(key)
      }
    },
    dump() {
      const out: Record<string, unknown> = {}
      for (const [key, value] of values)
        Object.defineProperty(out, key, { value, enumerable: true, writable: true, configurable: true })
      return out
    },
  }
}

/** What `clearState` matches: a key or a `defineState` key, a list of them, or a predicate on the key. */
export type StateKeys = string | StateKey<unknown> | Array<string | StateKey<unknown>> | ((key: string) => boolean)

/** `clearState`: each matched key returns to the `init` its `useState` gave, or with `reset: false` to `undefined`; no `keys` matches every key. */
export function clearState(app: { state: State }, keys?: StateKeys, { reset = true }: { reset?: boolean } = {}): void {
  const { state } = app
  const names = Object.keys(state.dump())
  const name = (key: string | StateKey<unknown>) => (typeof key === "string" ? key : key.key)
  const matched =
    keys === undefined
      ? names
      : typeof keys === "function"
        ? names.filter(keys)
        : Array.isArray(keys)
          ? keys.map(name)
          : [name(keys)]
  for (const key of matched) {
    if (!state.has(key)) continue
    if (reset) state.reset(key)
    else state.set(key, undefined)
  }
}
