import type { HamurEvent } from "../server/event.ts"
import type { $Fetch } from "../shared/fetch.ts"

declare global {
  interface ImportMeta {
    /** Set by the build's `define`; `undefined` where no build ran, which reads as the client. */
    readonly server?: boolean
  }
}

/** What `hamur/app` does on the server, registered when the server runtime loads, so no `src/app` module imports `src/server`. */
export interface ServerSide {
  $fetch: $Fetch
  createFetch(options?: { baseURL?: string | (() => string | undefined) }): $Fetch
  requestURL(event: HamurEvent): URL
  prerenderRoutes(args: Array<HamurEvent | string>): void
  /** What `can` answers in a server render; `undefined` outside a request. */
  decision(action: string, uid: string): boolean | undefined
}

let registered: ServerSide | undefined

export function setServerSide(side: ServerSide): void {
  registered = side
}

/** The registered server side, or `undefined` where no server module loaded (a client, a unit test of `src/app`). */
export function peekServerSide(): ServerSide | undefined {
  return registered
}

/** The registered server side; on the server an empty slot means the entry did not import the server runtime first, a bug. */
export function serverSide(caller: string): ServerSide {
  if (!registered)
    throw new Error(`${caller} ran on the server before the server runtime registered the server side of hamur/app`)
  return registered
}
