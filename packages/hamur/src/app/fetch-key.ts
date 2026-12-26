import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3087 } from "../shared/diagnostics/client/HAMUR_E3087.ts"
import type { FetchOptions } from "../shared/fetch.ts"

const SECRET_HEADERS = new Set(["cookie", "authorization"])

function stable(value: unknown): string {
  return JSON.stringify(value, (_name, item: unknown) => {
    if (item === null || typeof item !== "object" || Array.isArray(item)) return item
    const record = item as Record<string, unknown>
    return Object.fromEntries(
      Object.keys(record)
        .sort()
        .map((name) => [name, record[name]]),
    )
  })
}

/** A body whose content cannot be read at once, so it can be no part of a key. */
export function isOpaqueBody(body: unknown): body is Blob | ReadableStream | ArrayBuffer | ArrayBufferView {
  return (
    body instanceof Blob || body instanceof ReadableStream || body instanceof ArrayBuffer || ArrayBuffer.isView(body)
  )
}

// `JSON.stringify` reads these bodies as `{}`, so each is written out under a name no option has.
function bodyIdentity(url: string, body: unknown): Record<string, unknown> {
  if (body === undefined) return {}
  if (body instanceof URLSearchParams) return { urlencoded: [...body] }
  if (body instanceof FormData) {
    const pairs = [...body].map(([name, value]) => [
      name,
      typeof value === "string" ? value : [value.name, value.size, value.type, value.lastModified],
    ])
    return { multipart: pairs }
  }
  if (isOpaqueBody(body)) throw new DiagnosticError(HAMUR_E3087, { url, type: body.constructor.name })
  return { body }
}

/**
 * `$fetch:<METHOD>:<url>`, then `:<stable JSON>` of the remaining options that identify the request.
 * The key goes into the payload, so `cookie` and `authorization` are not part of it: the request-bound `$fetch` forwards them itself.
 */
export function fetchKey(url: string, options: FetchOptions = {}): string {
  const { method, signal: _signal, timeout: _timeout, retry: _retry, headers, body, ...rest } = options
  const identifying =
    headers === undefined ? [] : [...new Headers(headers)].filter(([name]) => !SECRET_HEADERS.has(name))
  const identity = { ...rest, ...bodyIdentity(url, body), ...(identifying.length ? { headers: identifying } : {}) }
  const extra = stable(identity)
  return `$fetch:${(method ?? "GET").toUpperCase()}:${url}${extra === "{}" ? "" : `:${extra}`}`
}
