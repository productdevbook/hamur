/// <reference path="../env.d.ts" />
import { loadStrategy } from "#hamur/auth/client"
import { definePlugin } from "hamur/app"
import { appendHeader, isCacheFork, setHeader, useLogger, type HamurEvent } from "hamur/server"
import { publicSession } from "../server/endpoint.ts"
import { markPersonal } from "../server/personal.ts"
import type { AuthPayload } from "./store.ts"

const logged = new Set<string>()

/** A prerendered or cached render is shared by every visitor and has no cookie, so it reads no session. */
function anonymous(event: HamurEvent): boolean {
  return import.meta.prerender === true || isCacheFork(event)
}

export default definePlugin(async (app) => {
  const { event } = app
  if (loadStrategy !== "server-first" || !event || anonymous(event)) return
  let session
  try {
    session = await publicSession(event)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (!logged.has(message)) {
      logged.add(message)
      useLogger(event).error(
        error,
        `@hamur/auth could not read the session for the page render, so the client fetches it: ${message}`,
        { tag: "auth" },
      )
    }
    return
  }
  const read = Object.keys(session).length ? session : null
  app.modulePayload.auth = { session: read } satisfies AuthPayload
  if (!read) return
  markPersonal(event)
  setHeader(event, "cache-control", "private, no-store")
  appendHeader(event, "vary", "Cookie")
})
