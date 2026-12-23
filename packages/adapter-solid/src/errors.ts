import type { AppContext as HamurApp, HamurRedirect } from "hamur/app"
import { createError, isRedirect, isHamurError } from "hamur/app"
import { publicError } from "hamur/adapter"

const PUBLIC_FIELDS = new Set(["name", "message", "status", "data", "fatal"])

/** A thrown value that is not an `Error` may reach a boundary as the `cause` of one, so a redirect is read back from it. */
export function redirectOf(error: unknown): HamurRedirect | undefined {
  if (isRedirect(error)) return error
  const cause = error instanceof Error ? error.cause : undefined
  return isRedirect(cause) ? cause : undefined
}

/**
 * What the server render's `onError` returns for a failure Solid handles: the masked error, as a copy with
 * only its public fields, because Solid writes every own property into the hydration script, and Bun adds `stack`,
 * `sourceURL`, `line` and `column`. A boundary's fallback receives this copy, never the error.
 */
export function serializableError(app: HamurApp, error: unknown): unknown {
  const redirect = redirectOf(error)
  if (redirect) return redirect
  const masked = publicError(app, error)
  const own = isRethrown(error)
  const original = originals.get(error as object) ?? error
  if (!isHamurError(masked)) return own ? markRethrown(masked) : masked
  const copy = createError({ status: masked.status, message: masked.message, data: masked.data, fatal: masked.fatal })
  for (const key of Object.getOwnPropertyNames(copy))
    if (!PUBLIC_FIELDS.has(key)) delete (copy as unknown as Record<string, unknown>)[key]
  if (typeof original === "object" && original !== null) originals.set(copy, original)
  return own ? markRethrown(copy) : copy
}

/** The error a serializable copy stands for, which the `error` hook and the request log see. */
const originals = new WeakMap<object, unknown>()

export function originalOf(error: unknown): unknown {
  return typeof error === "object" && error !== null ? (originals.get(error) ?? error) : error
}

const rethrown = new WeakSet<object>()

/** Marks an error a route boundary's own render threw: no route boundary above may catch it. */
export function markRethrown<T>(error: T): T {
  if (typeof error === "object" && error !== null) rethrown.add(error)
  return error
}

export function isRethrown(error: unknown): boolean {
  return typeof error === "object" && error !== null && rethrown.has(error)
}
