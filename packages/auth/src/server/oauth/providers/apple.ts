import { DiagnosticError } from "hamur/server/internal"
import { signJWT, type HandlerContext, type JWTPayload, type Secret } from "hamur/server"
import { APPLE_ORIGIN } from "./catalog.ts"
import { idTokenClaims, presetHandler, type OAuthPreset, type OAuthPresetBaseOptions } from "./preset.ts"
import { HAMUR_E5130 } from "../../../diagnostics/HAMUR_E5130.ts"

export interface AppleConfig {
  /** The 10-character Team ID of the Apple developer account. */
  teamId?: string
  /** The Key ID of the Sign in with Apple private key. */
  keyId?: string
  /** That key as PKCS #8 PEM (the `.p8` file), usually `env("APPLE_PRIVATE_KEY")`. */
  privateKey?: Secret
}

/** The user: the `id_token` claims (`sub`, `email`, `email_verified`, …), with `name` from the first sign-in's `user` field. */
export interface AppleUser extends JWTPayload {
  sub: string
  email?: string
  name?: { firstName?: string; lastName?: string }
}

const SECRET_TTL = 3600
const RENEW_BEFORE = 300

async function importPrivateKey(pem: string): Promise<CryptoKey> {
  const body = pem
    .replace(/\\n/g, "\n")
    .replace(/-----(BEGIN|END) PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "")
  let der: Uint8Array<ArrayBuffer>
  try {
    der = Uint8Array.from(atob(body), (char) => char.charCodeAt(0))
  } catch {
    throw new DiagnosticError(HAMUR_E5130, {
      subject: "@hamur/auth: oauthApple privateKey",
      expected: "a PKCS #8 PEM key (the .p8 file)",
    })
  }
  return crypto.subtle.importKey("pkcs8", der, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"])
}

const text = (value: unknown): string | undefined =>
  typeof value === "string" && value !== "" ? value.slice(0, 256) : undefined

/** The `name` of the `user` form field Apple posts on the first sign-in only. */
function nameOf(field: string | null): AppleUser["name"] {
  if (field === null) return undefined
  let value: unknown
  try {
    value = JSON.parse(field)
  } catch {
    return undefined
  }
  const name = (value as { name?: { firstName?: unknown; lastName?: unknown } } | null)?.name
  if (typeof name !== "object" || name === null) return undefined
  const firstName = text(name.firstName)
  const lastName = text(name.lastName)
  return firstName || lastName ? { ...(firstName ? { firstName } : {}), ...(lastName ? { lastName } : {}) } : undefined
}

export function appleRecord(): OAuthPreset<AppleConfig>["record"] {
  let key: { pem: string; value: Promise<CryptoKey> } | undefined
  let secret: { id: string; value: string; until: number } | undefined
  return () => ({
    authorizationURL: `${APPLE_ORIGIN}/auth/authorize`,
    tokenURL: `${APPLE_ORIGIN}/auth/token`,
    scope: ["name", "email"],
    tokenAuth: "client_secret_post",
    responseMode: "form_post",
    pkce: false,
    async clientSecret({ event, clientId, read }) {
      const teamId = read(event, "teamId")
      const keyId = read(event, "keyId")
      const pem = read(event, "privateKey")
      const id = `${teamId}\n${keyId}\n${clientId}\n${pem}`
      const now = Math.floor(Date.now() / 1000)
      if (secret?.id === id && now < secret.until) return secret.value
      if (key?.pem !== pem) key = { pem, value: importPrivateKey(pem) }
      const value = await signJWT({}, await key.value, {
        alg: "ES256",
        kid: keyId,
        issuer: teamId,
        subject: clientId,
        audience: APPLE_ORIGIN,
        expiresIn: SECRET_TTL,
      })
      secret = { id, value, until: now + SECRET_TTL - RENEW_BEFORE }
      return value
    },
    async profile({ tokens, params, clientId }) {
      const claims = await idTokenClaims(tokens.id_token, `${APPLE_ORIGIN}/auth/keys`, {
        issuer: APPLE_ORIGIN,
        audience: clientId,
      })
      const name = nameOf(params.get("user"))
      return { ...claims, ...(name ? { name } : {}) }
    },
    mapUser: (profile) => profile,
  })
}

export const apple: OAuthPreset<AppleConfig> = { name: "apple", record: appleRecord() }

/**
 * Sign in with Apple, a `form_post` flow: declare the route with `method: "*"`. The module lists Apple's origin
 * in `routeRules["<route>"].originCheck.allow` when `handler: oauthApple({ … })` sits on a route without a parameter.
 */
export function oauthApple(
  options: OAuthPresetBaseOptions<AppleUser> & AppleConfig,
): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler({ name: "apple", record: appleRecord() }, options)
}
