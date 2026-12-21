import type { ActionName, EntityRef, ResourceOf } from "../../shared/authz.ts"
import { requestEvent, eventInternals, runtimeInfo, type HamurEvent } from "../event.ts"
import { explain, type AuthzExplanation } from "./authorize.ts"
import { setPrincipal } from "./define.ts"
import { leaveUnrecorded } from "./record.ts"

/**
 * `explain` on an event for `GET <baseURL>` with no cookies, `principal` in place of the resolver's; the entity sources
 * run as in a request, and the check is not recorded. `event` is the devtools request, whose server settings the new event takes.
 */
export async function explainAs(
  event: HamurEvent,
  principal: EntityRef,
  action: string,
  resource: EntityRef,
  context?: Record<string, unknown>,
): Promise<AuthzExplanation> {
  const { settings } = eventInternals(event)
  const asked = requestEvent(new Request(new URL(settings.baseURL ?? "/", event.url)), settings, {
    runtime: runtimeInfo(event),
  })
  leaveUnrecorded(asked)
  await setPrincipal(asked, principal)
  return explain(asked, action as ActionName, resource as EntityRef<ResourceOf<ActionName>>, { context })
}
