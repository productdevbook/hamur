import { isSocketEvent, type HamurEvent } from "hamur/server"
import { identityOf } from "hamur/server/internal"

const upgrades = new WeakSet<HamurEvent>()

/** The socket this request may open gets no user session from its cookie. */
export function noteTokenRequest(event: HamurEvent): void {
  if (!isSocketEvent(event)) upgrades.add(event)
}

/** The running call acts as its access token's user, or its socket was opened with one, so it has no user session. */
export const isTokenRequest = (event: HamurEvent): boolean =>
  identityOf(event) !== undefined || (isSocketEvent(event) && upgrades.has(event))
