import type { HamurEvent } from "hamur/server"

const personal = new WeakSet<HamurEvent>()

/** The render put a user's session in the page, so no shared cache may keep the answer. */
export function markPersonal(event: HamurEvent): void {
  personal.add(event)
}

/** `private, no-store` and `Vary: Cookie` on a personal answer, over any route-rule `headers` value. */
export function withPersonalHeaders(event: HamurEvent, response: Response): void {
  if (!personal.has(event)) return
  response.headers.set("cache-control", "private, no-store")
  const vary = response.headers.get("vary")
  if (!vary?.split(",").some((name) => name.trim().toLowerCase() === "cookie"))
    response.headers.set("vary", vary ? `${vary}, Cookie` : "Cookie")
}
