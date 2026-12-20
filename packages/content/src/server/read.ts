import { createError, useEvent, type HamurEvent } from "hamur/server"
import { callerOf, isCacheFork, leaveCache } from "hamur/server/internal"
import {
  appGrant,
  grantFor,
  type ClosedRead,
  type ReadFor,
  type ReadGrant,
  type ReadRefusal,
} from "../runtime/grant.ts"
import { QueryError } from "../runtime/query.ts"
import { dbStore, serverStore } from "../runtime/server-store.ts"

export interface ReaderSources {
  /** The `user` of the request's session; `undefined` without `@hamur/auth`. */
  sessionUser: ((event: HamurEvent) => Promise<unknown>) | undefined
  /** Whether the app's policies let the request's user view the collection; `undefined` without `@hamur/cms`. */
  mayView(): ((event: HamurEvent, collection: string) => Promise<boolean>) | undefined
}

/** The paths this instance logged, so one asked again does not log again. */
const LOGGED_MAX = 1_000

function runningEvent(): HamurEvent | undefined {
  try {
    return useEvent()
  } catch {
    return undefined
  }
}

/** The event a query of `name` runs on: without one, the running request for a collection made at run time, which only a site has. */
export const eventFor = (event: HamurEvent | undefined, name: string): HamurEvent | undefined =>
  event ?? (Object.hasOwn(serverStore()?.collections ?? {}, name) ? undefined : runningEvent())

/** Whether the answer is made for every visitor: the event, or a request that called it in process, fills a cache. */
function isForEveryone(event: HamurEvent): boolean {
  for (let at: HamurEvent | undefined = event; at; at = callerOf(at.request)) if (isCacheFork(at)) return true
  return false
}

/**
 * Decides who reads a closed collection. The request leaves every cache first, so what one reader may see is stored for no other; where
 * the answer has begun and can no longer leave, the reader is as one who is signed out. An unknown `read` is refused, and an error of the
 * session or of the policies is thrown.
 */
export function createClosedRead({ sessionUser, mayView }: ReaderSources): ClosedRead {
  const logged = new Set<string>()
  const lateRead = (event: HamurEvent, name: string) => {
    const path = event.url.pathname
    if (logged.has(path)) return
    if (logged.size >= LOGGED_MAX) logged.clear()
    logged.add(path)
    event.log
      .child({ name: "content" })
      .warn(
        `content: ${path} read collection ${JSON.stringify(name)} after its cached answer had begun, so it read no entries; take the cache off the route, or read the collection before the page streams`,
      )
  }
  const isSignedIn = async (event: HamurEvent): Promise<boolean> => {
    const { accessToken, user } = event.context as { accessToken?: unknown; user?: unknown }
    if (accessToken) return user !== undefined && user !== null
    const found = await sessionUser?.(event)
    return found !== undefined && found !== null
  }
  const decide = async (event: HamurEvent, name: string, read: unknown): Promise<ReadGrant | ReadRefusal> => {
    if (!leaveCache(event, `read collection ${JSON.stringify(name)}, which has read ${JSON.stringify(read)}`)) {
      lateRead(event, name)
      return "signedOut"
    }
    if (isForEveryone(event)) return "signedOut"
    if (read === "policy" && (await mayView()?.(event, name))) return appGrant(name)
    if (!(await isSignedIn(event))) return "signedOut"
    return read === "signedIn" ? appGrant(name) : "refused"
  }
  return async (given, name, read, signIn) => {
    const event = given ?? runningEvent()
    if (!event)
      throw new QueryError(
        `queryCollection(${JSON.stringify(name)}): its read is ${JSON.stringify(read)} and no request is running, so nobody is asking; a task reads it with queryCollection(undefined, ${JSON.stringify(name)}, { asApp: true })`,
      )
    const answer = await decide(event, name, read)
    if (signIn && answer === "signedOut") throw createError({ status: 401, message: "Unauthorized" })
    return answer
  }
}

/** Whether the reader of `event` may read the published entries of `name`, a collection of the app or of the request's site; one that does not exist is refused. */
export async function readGrant(
  event: HamurEvent | undefined,
  name: string,
  as: ReadFor = "reader",
): Promise<ReadGrant | ReadRefusal> {
  const collections = serverStore()?.collections ?? {}
  const meta = Object.hasOwn(collections, name)
    ? collections[name]
    : event && (await dbStore()?.collection?.(name, event))
  return meta ? grantFor(event, name, meta, { as }) : "refused"
}

/** `readGrant` as a yes or no, for a route of the app that shows a collection, or an output of its own. */
export const canReadCollection = async (event: HamurEvent, name: string): Promise<boolean> =>
  typeof (await readGrant(event, name)) !== "string"
