import { createError, useSession, type HamurEvent } from "hamur/server"

const password = process.env.SESSION_PASSWORD as string

export async function requireUser(event: HamurEvent) {
  const session = await useSession<{ user?: string }>(event, { password })
  if (!session.data.user) throw createError({ status: 401, message: "Not signed in" })
  return { id: session.data.user }
}
