import type { CookieOptions, Secret } from "hamur/server"

export interface AuthSessionConfig {
  /** Cookie name; default `"__Host-hamur-auth"`, or `"hamur-auth"` when `cookie` sets `domain`, a `path` other than `"/"` or `secure: false`. */
  name?: string
  /** At least 32 characters, or `env("NAME")`; default the app key `HAMUR_KEY`. */
  password?: Secret
  /** Seconds from the session's creation until it reads as empty; default 604800 (7 days). */
  maxAge?: number
  /** Seconds without a request after which the session reads as empty. */
  idleTimeout?: number
  /** A storage mount that keeps the data, the cookie holding only its id; default `false`, the sealed cookie. */
  storage?: string | false
  cookie?: Omit<CookieOptions, "maxAge" | "expires">
}

/** Where `useUserSession` gets the session first. */
export type AuthLoadStrategy = "server-first" | "client-only" | "none"

/** Where the `auth` and `guest` route middleware and `requireUser` send a navigation; app paths. */
export interface AuthRedirectConfig {
  /** Where a logged-out visitor goes, with `?redirect=<app path>`; default `"/login"`. */
  login?: string
  /** Where `guest` sends a logged-in visitor when `redirect` is not an app path; default `"/"`. */
  home?: string
}

/** `auth.oauth.<provider>`; a secret key takes the text or `env("NAME")`. */
export interface OAuthProviderConfig {
  clientId?: Secret
  clientSecret?: Secret
  redirectURL?: string
  /** Provider keys: `tenant` (microsoft), `baseURL` (gitlab), `teamId`, `keyId`, `privateKey` (apple), … */
  [key: string]: Secret | undefined
}

/** The relying party of the passkey handlers. */
export interface WebAuthnConfig {
  /** The RP id: the origins' host or a parent domain of it; without it, a host a `server.allowedHosts` list matches (the request host under `hamur dev`). */
  rpID?: string
  /** Default the RP id. */
  rpName?: string
  /** The origins a response may come from; default `https://<rpID>`. */
  origins?: string[]
}

/** What `sendAuthLink` mails. */
export type AuthLinkPurpose = "magic-link" | "verify-email" | "password-reset"

/** The mailed link of one purpose. */
export interface AuthEmailConfig {
  /** The app page the link opens, with `?token=` added; default `/auth/magic-link`, `/auth/verify-email` or `/auth/reset-password`. */
  page?: string
  /** The `app/mail/` template, sent when the app has it; default `AuthMagicLink`, `AuthVerifyEmail` or `AuthPasswordReset`. */
  template?: string
  subject?: string
  /** Seconds the link works; default 900, 86400 or 3600. */
  ttl?: number
}

export interface AuthConfig {
  session?: AuthSessionConfig
  /** `"server-first"` (default) reads the session in the server render; `"client-only"` fetches it after hydration; `"none"` waits for `fetch()`. */
  loadStrategy?: AuthLoadStrategy
  redirect?: AuthRedirectConfig
  /** OAuth provider presets by name (`github`, `google`, …). */
  oauth?: Record<string, OAuthProviderConfig>
  /** Passkeys. */
  webauthn?: WebAuthnConfig
  /** The links `sendAuthLink` mails, by purpose. */
  email?: Partial<Record<AuthLinkPurpose, AuthEmailConfig>>
  /** Personal access tokens. `user` is a file, relative to `rootDir`, that default-exports `(userId: string) => Promise<User | null>`. */
  accessTokens?: { user: string }
}

export interface ResolvedAuthOptions {
  session: {
    name: string
    password?: Secret
    maxAge: number
    idleTimeout?: number
    storage?: string
    cookie: Omit<CookieOptions, "maxAge" | "expires">
  }
  loadStrategy: AuthLoadStrategy
  redirect: Required<AuthRedirectConfig>
  oauth: Record<string, Record<string, unknown>>
  webauthn: WebAuthnConfig
  email: Record<AuthLinkPurpose, Required<Omit<AuthEmailConfig, "subject">> & { subject?: string }>
  accessTokens?: { user: string }
}
