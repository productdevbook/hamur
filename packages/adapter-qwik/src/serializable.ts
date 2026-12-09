import { _canSerialize } from "@qwik.dev/core/internal"
import { DiagnosticError } from "hamur/adapter"

const describe = (value: unknown): string => {
  if (typeof value === "function") return "a function"
  if (typeof value === "object" && value !== null)
    return `an instance of ${(value as { constructor?: { name?: string } }).constructor?.name || "an unnamed class"}`
  return `a ${typeof value}`
}

/** The place and kind of the first value under `value` that Qwik's container state cannot hold, looking inside plain objects and arrays. */
function find(value: unknown, path: string): { path: string; kind: string } | undefined {
  if (typeof value === "object" && value !== null) {
    const proto = Object.getPrototypeOf(value)
    if (Array.isArray(value)) {
      for (let index = 0; index < value.length; index++) {
        const found = find(value[index], `${path}[${index}]`)
        if (found) return found
      }
      return undefined
    }
    if (proto === Object.prototype || proto === null) {
      for (const [key, item] of Object.entries(value)) {
        const found = find(item, `${path}.${key}`)
        if (found) return found
      }
      return undefined
    }
  }
  return _canSerialize(value) ? undefined : { path, kind: describe(value) }
}

/**
 * Throws a message that names the page and the value when the payload's `data` holds something Qwik cannot write into the page's
 * state (a class instance, a function, a symbol), where Qwik's own error names neither. Payload types do not help: the store, not the
 * payload, carries the data to the browser, and a resumed page has no client to revive a value with.
 */
export function assertSerializable(payload: unknown, pathname: string): void {
  const { data } = (payload ?? {}) as { data?: unknown }
  const found = find(data, "data")
  if (!found) return
  throw new DiagnosticError(
    "HAMUR_E4712",
    `@hamur/adapter-qwik: the data of ${pathname} holds ${found.kind} at ${found.path}, which Qwik cannot serialize into the page; return plain objects, arrays, primitives, Date, URL, Map or Set from the loader`,
  )
}
