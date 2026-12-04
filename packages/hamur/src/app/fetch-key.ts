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

/**
 * `$fetch:<METHOD>:<url>`, then `:<stable JSON>` of the remaining options that identify the request.
 * The key goes into the payload, so `cookie` and `authorization` are not part of it: the request-bound `$fetch` forwards them itself.
 */
export function fetchKey(url: string, options: FetchOptions = {}): string {
  const { method, signal: _signal, timeout: _timeout, retry: _retry, headers, ...rest } = options
  const identifying =
    headers === undefined ? [] : [...new Headers(headers)].filter(([name]) => !SECRET_HEADERS.has(name))
  const identity = { ...rest, ...(identifying.length ? { headers: identifying } : {}) }
  const extra = stable(identity)
  return `$fetch:${(method ?? "GET").toUpperCase()}:${url}${extra === "{}" ? "" : `:${extra}`}`
}
