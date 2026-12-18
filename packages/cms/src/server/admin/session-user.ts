import { getUserSession } from "@hamur/auth/server"
import type { HamurEvent } from "hamur/server"

/** The session's `user.id`, the id `cms_memberships` holds. */
export async function sessionUser(event: HamurEvent): Promise<string | undefined> {
  const { user } = await getUserSession(event)
  const id = (user as { id?: unknown } | undefined)?.id
  return typeof id === "string" || typeof id === "number" ? String(id) : undefined
}
