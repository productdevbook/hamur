declare module "#hamur/auth/options" {
  export const session: import("./types.ts").ResolvedAuthOptions["session"]
}

interface ImportMeta {
  readonly dev?: boolean
  readonly prerender?: boolean
}

declare module "#hamur/auth/client" {
  export const loadStrategy: import("./types.ts").AuthLoadStrategy
  /** False for `"none"` and for html, whose pages do not re-render on the client. */
  export const fetchAfterMount: boolean
}

declare module "#hamur/auth/guards" {
  export const redirect: import("./types.ts").ResolvedAuthOptions["redirect"]
  export const baseURL: string
}

declare module "#hamur/auth/oauth" {
  /** `auth.oauth` of the config, by provider. */
  export const oauth: Record<string, Record<string, unknown>>
}

declare module "#hamur/auth/webauthn" {
  /** `auth.webauthn` of the config, and what the start checks and the single-use check read. */
  export const webauthn: import("./types.ts").WebAuthnConfig & {
    /** An app handler is written as a call of `webAuthnRegister` or `webAuthnAuthenticate`. */
    used: boolean
    /** `server.allowedHosts` is a list. */
    listedHosts: boolean
  }
}

declare module "#hamur/auth/single-use" {
  /** What the first call's and the start's single-use checks read. */
  export const singleUse: {
    preset: string
    /** The `session` mount's driver when the app uses a single-use name and the mount counts in one process only (`memory`, `fs`). */
    inProcess?: string
  }
}

declare module "#hamur/auth/email" {
  export const email: import("./types.ts").ResolvedAuthOptions["email"]
  /** `site.url` of the config; the server's resolved site is read first. */
  export const siteUrl: string | null
  /** The names of the `app/mail/` templates. */
  export const templates: readonly string[]
  /** `@hamur/mail/server`, declared here since `@hamur/auth` does not depend on it; `undefined` when `@hamur/mail` is not in `modules`. */
  export const loadMail:
    | (() => Promise<{
        sendMail(message: {
          to: { address: string }
          subject: string
          html?: string
          template?: string
          props?: Record<string, unknown>
        }): Promise<unknown>
      }>)
    | undefined
}

declare module "#hamur/auth/access-tokens" {
  interface TokenDatabase {
    first<T>(strings: TemplateStringsArray, ...values: Array<string | null>): PromiseLike<T | undefined>
    run(strings: TemplateStringsArray, ...values: Array<string | null>): PromiseLike<unknown>
  }
  /** `undefined` without `auth.accessTokens`; `loadDb` is `@hamur/db/server`, declared here since `@hamur/auth` does not depend on it. */
  export const accessTokens:
    | {
        loadDb(): Promise<{ useDatabase(): TokenDatabase }>
        loadUser(): Promise<{ default(userId: string): Promise<import("./index.ts").User | null> }>
      }
    | undefined
}

declare module "#hamur/auth/atproto" {
  /** The app's `oauthAtproto` routes without a parameter, below `app.baseURL`; `load` imports the module that defines each */
  export const routes: { path: string; load(): Promise<unknown> }[]
  /** node and bun presets: a fetch that refuses a host resolving to a blocked address and connects to the address it checked; else `undefined`. */
  export const hostFetch: ((url: string, init: RequestInit) => Promise<Response>) | undefined
}
