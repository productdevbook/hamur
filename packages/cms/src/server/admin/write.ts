import type { HamurEvent } from "hamur/server"
import { sameRequestOrigin } from "hamur/server/internal"

const WRITES = new Set(["POST", "PUT", "PATCH", "DELETE"])

/** A JSON answer `{ message }` that no cache keeps. */
export const answerMessage = (status: number, message: string): Response =>
  Response.json({ message }, { status, headers: { "cache-control": "private, no-store" } })

/**
 * `Sec-Fetch-Site` when the browser sends it, else the `Origin` header against the site's origin: the tenant's, scheme and port
 * included, or the host of it that was asked, under `app.origin`, else the request's host; `Origin: null` never passes. A request with
 * neither is no browser's.
 */
function sameOrigin(event: HamurEvent): boolean {
  const { headers } = event.request
  const site = headers.get("sec-fetch-site")
  if (site !== null) return site === "same-origin" || site === "none"
  const origin = headers.get("origin")
  return origin === null || sameRequestOrigin(event, origin)
}

/**
 * The refusal of a CMS write that breaks its rules, read before its body and its session: the origin check against the site's own
 * origin, so another tenant's host is refused too, then `application/json` only, which no HTML form can send. `undefined` lets it
 * through, as it does every read.
 */
export function refuseWrite(event: HamurEvent): Response | undefined {
  if (!WRITES.has(event.request.method)) return undefined
  if (!sameOrigin(event)) return answerMessage(403, "Cross-origin request blocked")
  const type = event.request.headers.get("content-type")?.split(";")[0]!.trim().toLowerCase()
  if (type !== "application/json") return answerMessage(415, "CMS writes take application/json")
  return undefined
}
