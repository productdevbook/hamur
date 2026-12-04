/// <reference path="../env.d.ts" />
import { baseURL, redirect as targets } from "#hamur/auth/guards"
import { redirect } from "hamur/app"
import { getRequestURL, isHamurError, prefersHtml, type FunctionMiddleware } from "hamur/server"
import type { User, UserSessionData } from "../index.ts"
import { loginTarget } from "../runtime/targets.ts"
import { requireUserSession } from "./session.ts"

/** What `requireUser` puts on the context. */
export interface RequiredUser {
  user: User
  session: UserSessionData & { user: User; id: string }
}

/** A `GET` or `HEAD` that prefers HTML; a WebSocket upgrade never is one, whatever its `Accept`. */
function isDocument(request: Request): boolean {
  if (request.headers.get("upgrade")?.toLowerCase() === "websocket") return false
  return (request.method === "GET" || request.method === "HEAD") && prefersHtml(request)
}

function appPath(url: URL): string {
  const base = baseURL.replace(/\/+$/, "")
  const path =
    base && (url.pathname === base || url.pathname.startsWith(`${base}/`))
      ? url.pathname.slice(base.length) || "/"
      : url.pathname
  return `${path}${url.search}`
}

/** The `server` part of `requireUser`. In a request list (its `context` is `event.context`) a document request goes to the login page; anything else is the 401. */
export const guard: NonNullable<FunctionMiddleware<{}, RequiredUser>["server"]> = async ({ event, context, next }) => {
  let session: RequiredUser["session"]
  try {
    session = await requireUserSession(event)
  } catch (error) {
    if (isHamurError(error) && error.status === 401 && context === event.context && isDocument(event.request))
      throw redirect(loginTarget(targets.login, appPath(getRequestURL(event))))
    throw error
  }
  return next({ context: { user: session.user, session } })
}
