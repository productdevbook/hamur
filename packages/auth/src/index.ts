import type { HamurEvent } from "hamur/server"

export { default } from "./module.ts"
export type { AuthConfig, AuthLoadStrategy, AuthSessionConfig } from "./types.ts"

/** The signed-in user; an app adds its fields with `declare module "@hamur/auth" { interface User { … } }`. */
export interface User {}

/** Fields of the user session besides `user` and `secure`, added the same way. */
export interface UserSession {}

/** Fields kept in the session that never leave the server: not in the session endpoint, not in the payload. */
export interface SecureSessionData {}

export type UserSessionData = UserSession & { user?: User; secure?: SecureSessionData }

/** The user session as the session endpoint answers it: without `id` and `secure`. */
export type PublicUserSession = Omit<UserSessionData, "secure">

/** The access token of the request, as `requireAccessToken` puts it on `event.context`. */
export interface AccessToken {
  id: string
  scopes: string[]
}

declare module "hamur" {
  interface HamurHooks {
    /** A module that spends single-use tokens adds the option of its own that brings the use (`"cms.tenancy"`), so the build checks the `session` mount and names that option. */
    "auth:singleUse": (uses: string[]) => void | Promise<void>
  }
}

declare module "hamur/server" {
  interface HamurEventContext {
    /** Set by `requireAccessToken`, with the token's user as `user`. */
    accessToken?: AccessToken
  }
  interface ServerHooks {
    /** Before `GET <baseURL>_hamur/auth/session` answers a session with keys; may add fields, and a throw is the answer. */
    "auth:session:fetch": (session: PublicUserSession, event: HamurEvent) => void | Promise<void>
    /** Before `clearUserSession` (and `DELETE <baseURL>_hamur/auth/session`) clears the session. */
    "auth:session:clear": (session: UserSessionData & { id: string }, event: HamurEvent) => void | Promise<void>
  }
}
