/// <reference path="../../../env.d.ts" />
import { oauth as configured } from "#hamur/auth/oauth"
import {
  createError,
  JWTError,
  verifyJWT,
  type HandlerContext,
  type JWTAlgorithm,
  type JWTPayload,
  type Secret,
  type HamurEvent,
} from "hamur/server"
import { isEnvRef, readSecret, DiagnosticError } from "hamur/server/internal"
import {
  createOAuthHandler,
  type OAuthError,
  type OAuthHandlerOptions,
  type OAuthPresetHooks,
  type OAuthTokens,
} from "../handler.ts"
import { OAUTH_PROVIDERS, providerKeys } from "./catalog.ts"
import { HAMUR_E5111 } from "../../../diagnostics/HAMUR_E5111.ts"
import { HAMUR_E5132 } from "../../../diagnostics/HAMUR_E5132.ts"

/** The options every `oauth<Name>` takes; a provider adds its config keys. */
export interface OAuthPresetBaseOptions<User = Record<string, unknown>> {
  onSuccess(event: HamurEvent, result: { user: User; tokens: OAuthTokens }): unknown
  onError?(event: HamurEvent, error: OAuthError): unknown
  /** Replaces the provider's default scopes. */
  scope?: string[]
  authorizationParams?: Record<string, string>
  redirectURL?: string
  /** Default `auth.oauth.<name>.clientId`. */
  clientId?: Secret
}

/** The options of a preset with a client secret. */
export interface OAuthPresetOptions<User = Record<string, unknown>> extends OAuthPresetBaseOptions<User> {
  /** Default `auth.oauth.<name>.clientSecret`. */
  clientSecret?: Secret
}

/** A config key of the preset read at a request: its text, else the 500 that names where to set it. */
export type ReadKey = (event: HamurEvent, key: string) => string

/** What a provider adds to the engine, made from its config keys. */
export interface OAuthPresetRecord {
  authorizationURL: string
  tokenURL: string
  userURL?: string
  scope: string[]
  tokenAuth?: OAuthHandlerOptions["tokenAuth"]
  responseMode?: OAuthHandlerOptions["responseMode"]
  pkce?: boolean
  issuer?: string
  authorizationParams?: Record<string, string>
  /** A client secret the preset makes, in place of reading `clientSecret`. */
  clientSecret?(context: { event: HamurEvent; clientId: string; read: ReadKey }): Promise<string>
  profile?: OAuthPresetHooks["profile"]
  clientIdParam?: string
  tokenRequest?: OAuthPresetHooks["tokenRequest"]
  /** A provider that joins scopes with another separator (Strava, TikTok: `,`) gets them as one `scope` parameter so. */
  scopeSeparator?: string
  /** Appends the client id to the default scopes at the start. */
  clientIdScope?: boolean
  mapUser(profile: any, tokens: OAuthTokens): unknown
}

export interface OAuthPreset<Config = {}> {
  name: string
  record(config: Config): OAuthPresetRecord
}

type Values = Record<string, unknown>

const CALL_KEYS = new Set(["onSuccess", "onError", "scope", "authorizationParams"])

/** The name of the export, `oauthGitHub` for `github`. */
export const exportName = (name: string): string => `oauth${OAUTH_PROVIDERS[name]!.label}`
const PREFIX = "@hamur/auth: "
const named = (name: string): string => PREFIX + exportName(name)

/** The provider's config: `auth.oauth.<name>` under the options of the call; `""` is unset, and a key the preset does not take throws as the build does for `auth.oauth`. */
export function presetConfig(name: string, options: Values): Values {
  const config: Values = { ...(configured as Record<string, Values | undefined>)[name] }
  const keys = providerKeys(name)
  for (const [key, value] of Object.entries(options)) {
    if (CALL_KEYS.has(key)) continue
    if (!keys.includes(key))
      throw new DiagnosticError(HAMUR_E5132, {
        subject: named(name),
        name: JSON.stringify(key),
        allowed: keys.join(", "),
      })
    if (value !== undefined && value !== "") config[key] = value
  }
  return config
}

/** The user inside a provider's envelope; a profile without one is refused as a failed user request is. */
export function userOf(value: unknown): Record<string, unknown> {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) return value as Record<string, unknown>
  throw createError({ status: 401, message: "OAuth token request failed" })
}

const CLAIMS: Record<string, string> = {
  algorithm: "alg",
  key: "signature",
  signature: "signature",
  expired: "exp",
  not_before: "nbf",
  issuer: "iss",
  audience: "aud",
}

/** The claims of an `id_token` verified against `jwksUri`; a failure is 401 `Invalid ID token: <claim>`, with the claim named. */
export async function idTokenClaims(
  token: unknown,
  jwksUri: string,
  options: { issuer?: string; audience: string; algorithms?: JWTAlgorithm[]; clockTolerance?: number },
): Promise<JWTPayload> {
  let claims: JWTPayload
  try {
    claims = await verifyJWT(
      typeof token === "string" ? token : "",
      { jwksUri },
      {
        algorithms: options.algorithms ?? ["RS256"],
        ...(options.issuer === undefined ? {} : { issuer: options.issuer }),
        audience: options.audience,
        ...(options.clockTolerance === undefined ? {} : { clockTolerance: options.clockTolerance }),
      },
    )
  } catch (error) {
    if (!(error instanceof JWTError)) throw error
    throw createError({ status: 401, message: `Invalid ID token: ${CLAIMS[error.code] ?? error.code}` })
  }
  if (typeof claims.sub !== "string" || claims.sub === "")
    throw createError({ status: 401, message: "Invalid ID token: sub" })
  return claims
}

/** `https://<host>` for a host or an origin given with or without its scheme, without a trailing `/`. */
export function originOf(value: string): string {
  return (/^https?:\/\//i.test(value) ? value : `https://${value}`).replace(/\/+$/, "")
}

/** A key the preset needs when it is defined (one that shapes its URLs). */
export function requireKey(name: string, config: object, key: string): string {
  const value = (config as Values)[key]
  if (typeof value !== "string" || value === "")
    throw new DiagnosticError(HAMUR_E5111, {
      subject: named(name),
      requirement: `auth.oauth.${name}.${key}`,
    })
  return value
}

function reader(name: string, config: Values): ReadKey {
  return (_event, key) => {
    const given = config[key]
    const where = `auth.oauth.${name}.${key}`
    if (isEnvRef(given)) return readSecret(given, `${named(name)} ${where}`)
    if (typeof given === "string" && given !== "") return given
    throw new DiagnosticError(HAMUR_E5111, { subject: named(name), requirement: where })
  }
}

/** The raw handler body of a preset, its record over the OAuth engine. */
export function presetHandler<Config>(
  preset: OAuthPreset<Config>,
  options: OAuthPresetBaseOptions<any> & Config,
): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  const { name } = preset
  const config = presetConfig(name, options as unknown as Values)
  const record = preset.record(config as unknown as Config)
  const read = reader(name, config)
  const tokenAuth = record.tokenAuth ?? "client_secret_basic"
  const scopes = options.scope ?? record.scope
  return createOAuthHandler(
    {
      authorizationURL: record.authorizationURL,
      tokenURL: record.tokenURL,
      ...(record.userURL === undefined ? {} : { userURL: record.userURL }),
      clientId: "",
      ...(tokenAuth === "none" ? {} : { clientSecret: "" }),
      scope: record.scopeSeparator === undefined ? scopes : [],
      ...(record.issuer === undefined ? {} : { issuer: record.issuer }),
      tokenAuth,
      ...(record.responseMode === undefined ? {} : { responseMode: record.responseMode }),
      ...(record.pkce === undefined ? {} : { pkce: record.pkce }),
      authorizationParams: {
        ...record.authorizationParams,
        ...(record.scopeSeparator !== undefined && scopes.length ? { scope: scopes.join(record.scopeSeparator) } : {}),
        ...options.authorizationParams,
      },
      ...(typeof config.redirectURL === "string" ? { redirectURL: config.redirectURL } : {}),
      mapUser: record.mapUser,
      onSuccess: options.onSuccess,
      ...(options.onError ? { onError: options.onError } : {}),
    },
    {
      provider: name,
      clientId: (event) => read(event, "clientId"),
      clientSecret: (event, clientId) =>
        record.clientSecret ? record.clientSecret({ event, clientId, read }) : read(event, "clientSecret"),
      ...(record.profile ? { profile: record.profile } : {}),
      ...(record.clientIdScope && options.scope === undefined
        ? { scope: (clientId: string) => [...record.scope, clientId] }
        : {}),
      ...(record.clientIdParam ? { clientIdParam: record.clientIdParam } : {}),
      ...(record.tokenRequest ? { tokenRequest: record.tokenRequest } : {}),
    },
  )
}
