import { appendHeader, defineHandler, setHeader, type HamurEvent } from "hamur/server"
import type { PublicUserSession } from "../index.ts"
import { serverHooks } from "./hooks.ts"
import { clearUserSession, getUserSession } from "./session.ts"

/** The session without `id` and `secure`, after `auth:session:fetch` when it has keys; the endpoint and the render payload send it. */
export async function publicSession(event: HamurEvent): Promise<PublicUserSession> {
  const { id: _id, secure: _secure, ...session } = await getUserSession(event)
  const answer: PublicUserSession = session
  if (Object.keys(answer).length) await serverHooks()?.callHook("auth:session:fetch", answer, event)
  return answer
}

export const authSession = defineHandler({
  route: "/_hamur/auth/session",
  method: "GET",
  raw: true,
  async handler(_, { event }) {
    setHeader(event, "cache-control", "private, no-store")
    appendHeader(event, "vary", "Cookie")
    return publicSession(event)
  },
})

export const authSessionClear = defineHandler({
  route: "/_hamur/auth/session",
  method: "DELETE",
  raw: true,
  async handler(_, { event }) {
    await clearUserSession(event)
    return new Response(null, { status: 204 })
  },
})
