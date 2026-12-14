import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2450 } from "../shared/diagnostics/server/HAMUR_E2450.ts"
import { HAMUR_E2451 } from "../shared/diagnostics/server/HAMUR_E2451.ts"
import type { HamurEvent } from "./event.ts"
import { validatorsMatch } from "./cache.ts"

export interface CacheHeadersOptions {
  /** Sent as given; quote it (`"v42"`) or mark it weak (`W/"v42"`). */
  etag?: string
  modifiedTime?: Date | number | string
  /** Adds `max-age=<n>`. */
  maxAge?: number
  /** Joined with `", "` before `max-age`. */
  cacheControls?: string[]
}

const QUOTED = /^(?:W\/)?"[^"\r\n]*"$/

/** Sets `etag`, `last-modified` and `cache-control`; true, with status 304, when a `GET` or `HEAD` carries a validator that matches. */
export function handleCacheHeaders(event: HamurEvent, options: CacheHeadersOptions = {}): boolean {
  const headers = event.response.headers
  const { etag, modifiedTime, maxAge, cacheControls } = options
  if (etag !== undefined) {
    if (typeof etag !== "string" || !QUOTED.test(etag)) throw new DiagnosticError(HAMUR_E2450, { got: etag })
    headers.set("etag", etag)
  }
  if (modifiedTime !== undefined) {
    const time = new Date(modifiedTime)
    if (Number.isNaN(time.getTime())) throw new DiagnosticError(HAMUR_E2451, { got: String(modifiedTime) })
    headers.set("last-modified", time.toUTCString())
  }
  const controls = [...(cacheControls ?? []), ...(maxAge === undefined ? [] : [`max-age=${maxAge}`])]
  if (controls.length) headers.set("cache-control", controls.join(", "))
  if (event.method !== "GET" && event.method !== "HEAD") return false
  if (!validatorsMatch(event.request.headers, headers)) return false
  event.response.status = 304
  return true
}
