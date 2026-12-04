import { createError } from "hamur/app"

const MARK = "$hamurError"

interface SerializedError {
  [MARK]: true
  name: string
  message: string
  status?: number
  statusText?: string
  data?: unknown
  fatal?: true
  failure?: true
}

/** Svelte writes the error into the HTML as JSON for the client's `failed` snippet, and an `Error` serializes to `{}`. */
const failures = new WeakSet<object>()

/** Marks an error a route boundary's own render threw: no route boundary above may catch it. */
export function markFailure<T>(error: T): T {
  if (typeof error === "object" && error !== null) failures.add(error)
  return error
}

export function isFailure(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (failures.has(error) || failures.has((error as { cause?: object }).cause ?? {}))
  )
}

export function serializeError(error: unknown): unknown {
  if (!(error instanceof Error)) return error
  const { status, statusText, data, fatal } = error as Error & {
    status?: unknown
    statusText?: unknown
    data?: unknown
    fatal?: unknown
  }
  const serialized: SerializedError = { [MARK]: true, name: error.name, message: error.message }
  if (typeof status === "number") serialized.status = status
  if (typeof statusText === "string") serialized.statusText = statusText
  if (data !== undefined) serialized.data = data
  if (fatal === true) serialized.fatal = true
  if (isFailure(error)) serialized.failure = true
  return serialized
}

/** Hydration hands the `failed` snippet the parsed JSON; this gives it an `Error` again, as every other adapter does. */
export function reviveError(value: unknown): unknown {
  if (typeof value !== "object" || value === null || (value as Partial<SerializedError>)[MARK] !== true) return value
  const { name, message, status, statusText, data, fatal, failure } = value as SerializedError
  const revived =
    typeof status === "number"
      ? createError({
          status,
          message,
          ...(statusText ? { statusText } : {}),
          ...(data !== undefined ? { data } : {}),
          ...(fatal ? { fatal } : {}),
        })
      : Object.assign(new Error(message), { name })
  return failure ? markFailure(revived) : revived
}

const originals = new WeakMap<object, unknown>()

/** Server: remembers the error a serialized value stands for, which the failed snippet gets instead of the original. */
export function rememberOriginal<T>(serialized: T, original: unknown): T {
  if (typeof serialized === "object" && serialized !== null) originals.set(serialized, original)
  return serialized
}

export function originalOf(serialized: unknown): unknown {
  return typeof serialized === "object" && serialized !== null ? originals.get(serialized) : undefined
}
