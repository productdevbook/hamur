import { getUserSession } from "@hamur/auth/server"
import type { HamurEvent } from "hamur/server"

function idOf(user: unknown): string | undefined {
  const id = (user as { id?: unknown } | undefined)?.id
  return typeof id === "string" || typeof id === "number" ? String(id) : undefined
}

/** The session's `user.id`, the id `cms_memberships` holds. */
export const sessionUser = async (event: HamurEvent): Promise<string | undefined> =>
  idOf((await getUserSession(event)).user)

/** The id of the access token's user where `requireAccessToken` let the request in, else the session's. */
export async function requestUser(event: HamurEvent): Promise<string | undefined> {
  const { accessToken, user } = event.context as { accessToken?: unknown; user?: unknown }
  return accessToken ? idOf(user) : sessionUser(event)
}
