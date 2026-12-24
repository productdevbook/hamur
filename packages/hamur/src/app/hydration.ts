import type { AppContext } from "./app.ts"
import { payloadTypesOf } from "./payload.ts"
import type { ReducedValue } from "../shared/payload-types.ts"
import { reviveDeferred } from "../shared/revive.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3029 } from "../shared/diagnostics/client/HAMUR_E3029.ts"

interface Hydration {
  keys: Set<string>
  getters: Map<string, () => unknown>
  received?: Record<string, unknown>
  memo: Map<ReducedValue, unknown>
}

const hydrations = new WeakMap<AppContext, Hydration>()

function hydrationOf(app: AppContext): Hydration {
  let hydration = hydrations.get(app)
  if (!hydration) hydrations.set(app, (hydration = { keys: new Set(), getters: new Map(), memo: new Map() }))
  return hydration
}

/** The client entry hands the payload's `hydration` field to the app context before its plugins run. */
export function receiveHydration(app: AppContext, values: unknown): void {
  hydrationOf(app).received = typeof values === "object" && values !== null ? (values as Record<string, unknown>) : {}
}

/** The values the server stores in `payload.hydration` after the render, or `undefined` when no plugin registered a key. */
export function dumpHydration(app: AppContext): Record<string, unknown> | undefined {
  const hydration = hydrations.get(app)
  if (!hydration?.getters.size) return undefined
  const out: Record<string, unknown> = {}
  for (const [key, get] of hydration.getters) out[key] = get()
  return out
}

/**
 * Hands a value from the server render to the client outside `useState`. Called in an app plugin: the server
 * stores `get()` in `payload.hydration[key]` after the render, the client calls `set(value)` when the plugin runs,
 * before `adapter.hydrate`, if the key is there.
 */
export function useHydration<T>(app: AppContext, key: string, get: () => T, set: (value: T) => void): void {
  const hydration = hydrationOf(app)
  if (hydration.keys.has(key)) throw new DiagnosticError(HAMUR_E3029, { key })
  hydration.keys.add(key)
  const { received } = hydration
  if (!received) return void hydration.getters.set(key, get)
  if (!Object.hasOwn(received, key)) return
  const value = (received[key] = reviveDeferred(received[key], payloadTypesOf(app), hydration.memo))
  set(value as T)
}
