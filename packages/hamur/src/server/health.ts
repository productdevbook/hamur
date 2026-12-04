/** What the health endpoint reports. */
export type HealthStatus = "ok" | "starting" | "draining"

let draining = false

/** The bun and node presets call it when a drain starts, so the health endpoint answers `draining` from then on. */
export function startDraining(): void {
  draining = true
}

export function isDraining(): boolean {
  return draining
}

/** `GET` and `HEAD` answer the status as JSON, another method `405`; never cached. */
export function healthResponse(method: string, status: HealthStatus): Response {
  const headers = { "cache-control": "no-store" }
  if (method !== "GET" && method !== "HEAD")
    return new Response(null, { status: 405, headers: { ...headers, allow: "GET, HEAD" } })
  const body = JSON.stringify({ status })
  return new Response(method === "HEAD" ? null : body, {
    status: status === "ok" ? 200 : 503,
    headers: { ...headers, "content-type": "application/json", "content-length": String(body.length) },
  })
}
