import {
  createError,
  useStorage,
  type HandlerContext,
  type JWTAlgorithm,
  type JWTPayload,
  type Secret,
  type HamurEvent,
} from "hamur/server"
import { timingSafeEqual, DiagnosticError } from "hamur/server/internal"
import {
  createOAuthHandler,
  noAnswer,
  readOAuthSecret,
  TIMEOUT,
  type OAuthError,
  type OAuthHandlerOptions,
  type OAuthTokens,
} from "./handler.ts"
import { idTokenClaims } from "./providers/preset.ts"
import { HAMUR_E5110 } from "../../diagnostics/HAMUR_E5110.ts"
import { HAMUR_E5130 } from "../../diagnostics/HAMUR_E5130.ts"

export interface OAuthOIDCOptions {
  /** The OpenID provider's issuer; its discovery document is read from `<issuer>/.well-known/openid-configuration`. */
  issuer: string
  clientId: Secret
  /** Without it the client is public: `tokenAuth` `none` with PKCE. */
  clientSecret?: Secret
  /** Default `["openid", "profile", "email"]`; `openid` is added when missing. */
  scope?: string[]
  /** Audiences an ID token may name besides `clientId`; default none. */
  audiences?: string[]
  onSuccess(event: HamurEvent, result: { user: JWTPayload; tokens: OAuthTokens }): unknown
  onError?(event: HamurEvent, error: OAuthError): unknown
}

interface Metadata {
  issuer: string
  authorization_endpoint: string
  token_endpoint: string
  jwks_uri: string
  algorithms: JWTAlgorithm[]
  token_endpoint_auth_methods_supported?: string[]
  authorization_response_iss_parameter_supported?: boolean
}

interface Stored {
  fetchedAt: number
  document: Record<string, unknown>
}

const DISCOVERY_TTL = 3600
const CLOCK_TOLERANCE = 60
const PROVIDER = "oidc"
const ENDPOINTS = ["authorization_endpoint", "token_endpoint", "jwks_uri"] as const
const STRING_LISTS = [
  "id_token_signing_alg_values_supported",
  "token_endpoint_auth_methods_supported",
  "response_modes_supported",
] as const
// The HMAC algorithms are left out: a JWKS never holds their key.
const ID_TOKEN_ALGORITHMS: JWTAlgorithm[] = [
  "RS256",
  "RS384",
  "RS512",
  "PS256",
  "PS384",
  "PS512",
  "ES256",
  "ES384",
  "Ed25519",
  "EdDSA",
]

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

function isHttps(value: unknown): value is string {
  if (typeof value !== "string") return false
  try {
    return new URL(value).protocol === "https:"
  } catch {
    return false
  }
}

const isStrings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((entry) => typeof entry === "string")

const invalid = (claim: string) => createError({ status: 401, message: `Invalid ID token: ${claim}` })
const discoveryFailed = () => createError({ status: 502, message: "OIDC discovery failed" })

async function storageKey(issuer: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(issuer)))
  return `oidc:${Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("")}`
}

function metadataOf(document: Record<string, unknown>, issuer: string): Metadata | { invalid: string } {
  if (document.issuer !== issuer) return { invalid: "issuer" }
  const endpoint = ENDPOINTS.find((field) => !isHttps(document[field]))
  if (endpoint) return { invalid: `${endpoint} is not an https URL` }
  const list = STRING_LISTS.find((field) => document[field] !== undefined && !isStrings(document[field]))
  if (list) return { invalid: `${list} is not a list of strings` }
  const iss = document.authorization_response_iss_parameter_supported
  if (iss !== undefined && typeof iss !== "boolean")
    return { invalid: "authorization_response_iss_parameter_supported is not a boolean" }
  const advertised = document.id_token_signing_alg_values_supported as string[] | undefined
  const algorithms: JWTAlgorithm[] = advertised
    ? ID_TOKEN_ALGORITHMS.filter((alg) => advertised.includes(alg))
    : ["RS256"]
  if (!algorithms.length) return { invalid: "id_token_signing_alg_values_supported names no algorithm Hamur verifies" }
  return {
    issuer,
    authorization_endpoint: document.authorization_endpoint as string,
    token_endpoint: document.token_endpoint as string,
    jwks_uri: document.jwks_uri as string,
    algorithms,
    ...(document.token_endpoint_auth_methods_supported === undefined
      ? {}
      : { token_endpoint_auth_methods_supported: document.token_endpoint_auth_methods_supported as string[] }),
    ...(iss === undefined ? {} : { authorization_response_iss_parameter_supported: iss }),
  }
}

const known = new Map<string, { fetchedAt: number; metadata: Metadata }>()
const inFlight = new Map<string, Promise<Metadata>>()

/** OIDC Discovery 1.0 §4, kept in the `cache` mount and in memory for an hour; concurrent requests share one fetch. */
async function discover(event: HamurEvent, issuer: string): Promise<Metadata> {
  const held = known.get(issuer)
  if (held && Date.now() < held.fetchedAt + DISCOVERY_TTL * 1000) return held.metadata
  let pending = inFlight.get(issuer)
  if (!pending) {
    pending = load(event, issuer).finally(() => inFlight.delete(issuer))
    inFlight.set(issuer, pending)
  }
  return pending
}

async function load(event: HamurEvent, issuer: string): Promise<Metadata> {
  const key = await storageKey(issuer)
  const storage = useStorage("cache")
  const stored = await storage.getItem(key).catch(() => undefined)
  if (
    isRecord(stored) &&
    typeof stored.fetchedAt === "number" &&
    Date.now() < stored.fetchedAt + DISCOVERY_TTL * 1000 &&
    isRecord(stored.document)
  ) {
    const metadata = metadataOf(stored.document, issuer)
    if (!("invalid" in metadata)) {
      known.set(issuer, { fetchedAt: stored.fetchedAt, metadata })
      return metadata
    }
  }
  const url = `${issuer.replace(/\/+$/, "")}/.well-known/openid-configuration`
  let response: Response
  let text: string
  try {
    response = await fetch(url, {
      headers: { accept: "application/json" },
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT),
    })
    text = await response.text()
  } catch {
    throw noAnswer()
  }
  let document: unknown
  try {
    document = JSON.parse(text)
  } catch {
    document = undefined
  }
  const log = event.log.child({ name: "hamur" })
  if (!response.ok || !isRecord(document)) {
    log.warn("OIDC discovery failed", { status: response.status })
    throw discoveryFailed()
  }
  const metadata = metadataOf(document, issuer)
  if ("invalid" in metadata) {
    if (metadata.invalid === "issuer") throw createError({ status: 502, message: "OIDC discovery issuer mismatch" })
    log.warn(`OIDC discovery failed: ${metadata.invalid}`)
    throw discoveryFailed()
  }
  const fetchedAt = Date.now()
  known.set(issuer, { fetchedAt, metadata })
  await storage.setItem(key, { fetchedAt, document } satisfies Stored, { ttl: DISCOVERY_TTL }).catch(() => {})
  return metadata
}

type TokenAuth = NonNullable<OAuthHandlerOptions["tokenAuth"]>

function clientAuth(methods: string[] | undefined, confidential: boolean): TokenAuth {
  if (!confidential) {
    if (methods === undefined || methods.includes("none")) return "none"
  } else {
    // OIDC Discovery §3: an absent list means client_secret_basic.
    if (methods === undefined || methods.includes("client_secret_basic")) return "client_secret_basic"
    if (methods.includes("client_secret_post")) return "client_secret_post"
  }
  throw createError({ status: 502, message: "OIDC provider supports no client authentication Hamur offers" })
}

async function verifyIDToken(
  token: unknown,
  check: {
    jwksUri: string
    algorithms: JWTAlgorithm[]
    issuer: string
    clientId: string
    audiences: string[]
    nonce: string | undefined
  },
): Promise<JWTPayload> {
  const claims = await idTokenClaims(token, check.jwksUri, {
    issuer: check.issuer,
    audience: check.clientId,
    algorithms: check.algorithms,
    clockTolerance: CLOCK_TOLERANCE,
  })
  if (claims.exp === undefined) throw invalid("exp")
  if (claims.iat === undefined) throw invalid("iat")
  const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud]
  if (!audience.every((aud) => aud === check.clientId || (typeof aud === "string" && check.audiences.includes(aud))))
    throw invalid("aud")
  if (claims.azp === undefined ? audience.length > 1 : claims.azp !== check.clientId) throw invalid("azp")
  if (typeof claims.nonce !== "string" || check.nonce === undefined || !timingSafeEqual(claims.nonce, check.nonce))
    throw invalid("nonce")
  return claims
}

/** The body of a raw `GET` handler that signs in with any OpenID provider through its discovery document; `user` is the verified ID token's claims. */
export function oauthOIDC(options: OAuthOIDCOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  const { issuer } = options
  if (!isHttps(issuer))
    throw new DiagnosticError(HAMUR_E5110, {
      subject: "oauthOIDC issuer",
      expected: "an https URL",
      shown: JSON.stringify(issuer),
    })
  if (options.scope !== undefined && !isStrings(options.scope))
    throw new DiagnosticError(HAMUR_E5130, { subject: "oauthOIDC scope", expected: "an array of strings" })
  if (options.audiences !== undefined && !isStrings(options.audiences))
    throw new DiagnosticError(HAMUR_E5130, { subject: "oauthOIDC audiences", expected: "an array of strings" })
  const given = options.scope ?? ["openid", "profile", "email"]
  const scope = given.includes("openid") ? given : ["openid", ...given]
  const audiences = options.audiences ?? []
  const confidential = options.clientSecret !== undefined

  return createOAuthHandler(
    {
      authorizationURL: issuer,
      tokenURL: issuer,
      clientId: options.clientId,
      ...(confidential ? { clientSecret: options.clientSecret! } : {}),
      scope,
      tokenAuth: confidential ? "client_secret_basic" : "none",
      onSuccess: (event, result) => options.onSuccess(event, result as { user: JWTPayload; tokens: OAuthTokens }),
      ...(options.onError ? { onError: options.onError } : {}),
    },
    {
      provider: PROVIDER,
      nonce: true,
      async endpoints(event) {
        const metadata = await discover(event, issuer)
        return {
          authorizationURL: metadata.authorization_endpoint,
          tokenURL: metadata.token_endpoint,
          ...(metadata.authorization_response_iss_parameter_supported === true ? { issuer } : {}),
          tokenAuth: clientAuth(metadata.token_endpoint_auth_methods_supported, confidential),
        }
      },
      clientId: () => readOAuthSecret(options.clientId, "clientId", "oauthOIDC"),
      clientSecret: () => readOAuthSecret(options.clientSecret!, "clientSecret", "oauthOIDC"),
      async profile({ event, tokens, clientId, nonce }) {
        const metadata = await discover(event, issuer)
        return verifyIDToken(tokens.id_token, {
          jwksUri: metadata.jwks_uri,
          algorithms: metadata.algorithms,
          issuer,
          clientId,
          audiences,
          nonce,
        })
      },
    },
  )
}
