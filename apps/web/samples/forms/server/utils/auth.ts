import { createError, useSession } from "hamur/server"
import type { HamurEvent } from "hamur/server"

type UserSession = { user?: string }

const password = process.env.SESSION_PASSWORD as string

export const getSession = (event: HamurEvent) => useSession<UserSession>(event, { password, maxAge: 60 * 60 * 24 * 7 })

export async function requireUser(event: HamurEvent): Promise<string> {
  const session = await getSession(event)
  if (!session.data.user) throw createError({ status: 401, message: "Sign in first" })
  return session.data.user
}
