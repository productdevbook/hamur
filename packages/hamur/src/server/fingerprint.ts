import type { HamurEvent } from "./event.ts"
import { addressKey } from "../shared/ip-ranges.ts"
import { assertStaticRead, requestHeaders } from "./static-guard.ts"
import { sha256Hex } from "./storage/sigv4.ts"
import { getRequestIP } from "./utils.ts"

export interface RequestFingerprintOptions {
  /** The client address (`getRequestIP`), an IPv6 one as its /64; default `true`. */
  ip?: boolean
  /** The request method; default `false`. */
  method?: boolean
  /** The URL path, without the query; default `false`. */
  path?: boolean
  /** The `user-agent` header; default `false`. */
  userAgent?: boolean
}

/** Hex SHA-256 of the chosen parts of the request joined with a line feed; a part the request lacks is empty. */
export function getRequestFingerprint(event: HamurEvent, options: RequestFingerprintOptions = {}): Promise<string> {
  const { ip = true, method = false, path = false, userAgent = false } = options
  if (userAgent) assertStaticRead(event, 'the header "user-agent"')
  const parts = [
    ...(ip ? [addressKey(getRequestIP(event) ?? "")] : []),
    ...(method ? [event.request.method] : []),
    ...(path ? [event.url.pathname] : []),
    ...(userAgent ? [requestHeaders(event.request).get("user-agent") ?? ""] : []),
  ]
  return sha256Hex(parts.join("\n"))
}
