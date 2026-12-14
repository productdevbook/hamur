import { isAppPath } from "./runtime/targets.ts"
import { OAUTH_PROVIDERS, providerKeys } from "./server/oauth/providers/catalog.ts"
import type { AuthLinkPurpose, ResolvedAuthOptions } from "./types.ts"
import { DiagnosticError, isEnvRef } from "hamur/kit"
import { HAMUR_E5101 } from "./diagnostics/HAMUR_E5101.ts"

export const DEFAULT_MAX_AGE = 604_800

const TOP_KEYS = ["session", "loadStrategy", "redirect", "oauth", "webauthn", "email", "accessTokens"]
const WEBAUTHN_KEYS = ["rpID", "rpName", "origins"]
const EMAIL_KEYS = ["page", "template", "subject", "ttl"]
const EMAIL: ResolvedAuthOptions["email"] = {
  "magic-link": { page: "/auth/magic-link", template: "AuthMagicLink", ttl: 900 },
  "verify-email": { page: "/auth/verify-email", template: "AuthVerifyEmail", ttl: 86_400 },
  "password-reset": { page: "/auth/reset-password", template: "AuthPasswordReset", ttl: 3600 },
}
const HOST_NAME = /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/
const REDIRECT_KEYS = ["login", "home"]
const LOAD_STRATEGIES = ["server-first", "client-only", "none"]
const SESSION_KEYS = ["name", "password", "maxAge", "idleTimeout", "storage", "cookie"]
const COOKIE_KEYS = ["domain", "path", "httpOnly", "secure", "sameSite", "partitioned"]
const SAME_SITE = ["lax", "strict", "none"]
const TOKEN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/
const MIN_PASSWORD = 32

function fail(message: string): never {
  throw new DiagnosticError(HAMUR_E5101, { text: message })
}

function shown(value: unknown): string {
  if (Array.isArray(value)) return "an array"
  if (typeof value === "function") return "a function"
  if (value === undefined) return "undefined"
  return JSON.stringify(value)
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

function onlyKeys(at: string, value: Record<string, unknown>, keys: string[]): void {
  for (const key of Object.keys(value))
    if (!keys.includes(key)) fail(`${at} has no ${JSON.stringify(key)} (it takes: ${keys.join(", ")})`)
}

function seconds(at: string, value: unknown): number | undefined {
  if (value === undefined) return undefined
  if (!(typeof value === "number" && Number.isSafeInteger(value) && value >= 1))
    fail(`${at} must be a positive integer of seconds (got ${shown(value)})`)
  return value
}

/** `auth.oauth`, one object of config keys per provider preset; secret keys take the text or `env("NAME")`, and `""` is unset. */
function resolveOAuth(input: unknown): Record<string, Record<string, unknown>> {
  if (input === undefined) return {}
  if (!isObject(input)) fail(`auth.oauth must be an object (got ${shown(input)})`)
  onlyKeys("auth.oauth", input, Object.keys(OAUTH_PROVIDERS))
  const resolved: Record<string, Record<string, unknown>> = {}
  for (const [name, config] of Object.entries(input)) {
    const at = `auth.oauth.${name}`
    if (!isObject(config)) fail(`${at} must be an object (got ${shown(config)})`)
    const { secrets } = OAUTH_PROVIDERS[name]!
    onlyKeys(at, config, providerKeys(name))
    const kept: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(config)) {
      if (value === undefined || value === "") continue
      kept[key] = value
      if (secrets.includes(key)) {
        if (typeof value !== "string" && !isEnvRef(value)) fail(`${at}.${key} must be a string or env("NAME")`)
      } else if (typeof value !== "string") fail(`${at}.${key} must be a string (got ${shown(value)})`)
    }
    resolved[name] = kept
  }
  return resolved
}

function isOrigin(value: unknown): value is string {
  if (typeof value !== "string") return false
  try {
    const url = new URL(value)
    return (url.protocol === "https:" || url.protocol === "http:") && url.origin === value
  } catch {
    return false
  }
}

/** `auth.webauthn`; `rpID` must be each origin's host or a parent domain of it. */
function resolveWebAuthn(input: unknown): ResolvedAuthOptions["webauthn"] {
  if (input === undefined) return {}
  if (!isObject(input)) fail(`auth.webauthn must be an object (got ${shown(input)})`)
  onlyKeys("auth.webauthn", input, WEBAUTHN_KEYS)
  const { rpID, rpName, origins } = input
  if (rpID !== undefined && !(typeof rpID === "string" && HOST_NAME.test(rpID)))
    fail(`auth.webauthn.rpID must be a lowercase host name such as "example.com" (got ${shown(rpID)})`)
  if (rpName !== undefined && !(typeof rpName === "string" && rpName !== ""))
    fail(`auth.webauthn.rpName must be a non-empty string (got ${shown(rpName)})`)
  if (origins !== undefined) {
    if (!Array.isArray(origins) || !origins.length)
      fail(
        `auth.webauthn.origins must be a non-empty array of origins such as "https://example.com" (got ${shown(origins)})`,
      )
    for (const origin of origins) {
      if (!isOrigin(origin))
        fail(`auth.webauthn.origins entry ${shown(origin)} must be an origin such as "https://example.com"`)
      const host = new URL(origin).hostname
      if (typeof rpID === "string" && host !== rpID && !host.endsWith(`.${rpID}`))
        fail(
          `auth.webauthn.rpID ${JSON.stringify(rpID)} is not the host or a parent domain of origin ${JSON.stringify(origin)}`,
        )
    }
  }
  return {
    ...(rpID === undefined ? {} : { rpID: rpID as string }),
    ...(rpName === undefined ? {} : { rpName: rpName as string }),
    ...(origins === undefined ? {} : { origins: [...(origins as string[])] }),
  }
}

/** `auth.email` with the defaults; a purpose's `subject` defaults where `site.name` is known. */
function resolveEmail(input: unknown): ResolvedAuthOptions["email"] {
  const email = input === undefined ? {} : input
  if (!isObject(email)) fail(`auth.email must be an object (got ${shown(email)})`)
  onlyKeys("auth.email", email, Object.keys(EMAIL))
  const resolved = structuredClone(EMAIL)
  for (const purpose of Object.keys(EMAIL) as AuthLinkPurpose[]) {
    const given = email[purpose]
    if (given === undefined) continue
    const at = `auth.email.${purpose}`
    if (!isObject(given)) fail(`${at} must be an object (got ${shown(given)})`)
    onlyKeys(at, given, EMAIL_KEYS)
    const { page } = given
    if (page !== undefined) {
      if (!isAppPath(page)) fail(`${at}.page must be an app path such as "/auth/magic-link" (got ${shown(page)})`)
      if (/[?#]/.test(page)) fail(`${at}.page must be a path without a query or a hash (got ${shown(page)})`)
      resolved[purpose].page = page
    }
    for (const key of ["template", "subject"] as const) {
      const value = given[key]
      if (value === undefined) continue
      if (typeof value !== "string" || value === "")
        fail(`${at}.${key} must be a non-empty string (got ${shown(value)})`)
      resolved[purpose][key] = value
    }
    resolved[purpose].ttl = seconds(`${at}.ttl`, given.ttl) ?? resolved[purpose].ttl
  }
  return resolved
}

/** `auth.accessTokens`; whether its file exists is checked once the modules ran. */
function resolveAccessTokens(input: unknown): ResolvedAuthOptions["accessTokens"] {
  if (input === undefined) return undefined
  if (!isObject(input)) fail(`auth.accessTokens must be an object (got ${shown(input)})`)
  onlyKeys("auth.accessTokens", input, ["user"])
  const { user } = input
  if (typeof user !== "string" || user === "")
    fail(`auth.accessTokens.user must be the path of a file (got ${shown(user)})`)
  return { user }
}

/** The `auth` key checked, with the defaults; a password is never printed in a message. */
export function resolveOptions(input: unknown): ResolvedAuthOptions {
  if (input !== undefined && !isObject(input)) fail(`auth must be an object (got ${shown(input)})`)
  const auth = input ?? {}
  onlyKeys("auth", auth, TOP_KEYS)
  const session = auth.session ?? {}
  if (!isObject(session)) fail(`auth.session must be an object (got ${shown(session)})`)
  onlyKeys("auth.session", session, SESSION_KEYS)

  const { password } = session
  if (password !== undefined) {
    const literal = typeof password === "string" && password.length >= MIN_PASSWORD
    if (!literal && !isEnvRef(password))
      fail(`auth.session.password must be a string of at least ${MIN_PASSWORD} characters or env("NAME")`)
  }
  const maxAge = seconds("auth.session.maxAge", session.maxAge) ?? DEFAULT_MAX_AGE
  const idleTimeout = seconds("auth.session.idleTimeout", session.idleTimeout)
  const storage = session.storage ?? false
  if (storage !== false && !(typeof storage === "string" && storage !== ""))
    fail(`auth.session.storage must be a storage mount name or false (got ${shown(storage)})`)
  const cookie = session.cookie ?? {}
  if (!isObject(cookie)) fail(`auth.session.cookie must be an object (got ${shown(cookie)})`)
  for (const key of ["maxAge", "expires"])
    if (Object.hasOwn(cookie, key)) fail(`auth.session.cookie cannot set ${key}; use auth.session.maxAge`)
  onlyKeys("auth.session.cookie", cookie, COOKIE_KEYS)
  for (const key of ["path", "domain"]) {
    if (cookie[key] !== undefined && typeof cookie[key] !== "string")
      fail(`auth.session.cookie.${key} must be a string (got ${shown(cookie[key])})`)
  }
  for (const key of ["httpOnly", "secure", "partitioned"]) {
    if (cookie[key] !== undefined && typeof cookie[key] !== "boolean")
      fail(`auth.session.cookie.${key} must be true or false (got ${shown(cookie[key])})`)
  }
  const { sameSite } = cookie
  if (sameSite !== undefined && !SAME_SITE.includes(sameSite as string))
    fail(`auth.session.cookie.sameSite must be "lax", "strict" or "none" (got ${shown(sameSite)})`)
  if (sameSite === "none" && cookie.secure === false)
    fail(
      'auth.session.cookie.sameSite "none" needs secure: true; a browser drops a SameSite=None cookie without Secure',
    )
  const hostOnly = cookie.secure !== false && (cookie.path ?? "/") === "/" && cookie.domain === undefined
  const name = session.name ?? (hostOnly ? "__Host-hamur-auth" : "hamur-auth")
  if (typeof name !== "string" || !TOKEN.test(name))
    fail(`auth.session.name must be a cookie name (got ${shown(name)})`)
  if (/^__host-/i.test(name) && !hostOnly)
    fail(`auth.session.name ${JSON.stringify(name)} needs auth.session.cookie with secure, path "/" and no domain`)

  const loadStrategy = auth.loadStrategy ?? "server-first"
  if (!LOAD_STRATEGIES.includes(loadStrategy as string))
    fail(`auth.loadStrategy must be "server-first", "client-only" or "none" (got ${shown(loadStrategy)})`)

  const redirect = auth.redirect === undefined ? {} : auth.redirect
  if (!isObject(redirect)) fail(`auth.redirect must be an object (got ${shown(redirect)})`)
  onlyKeys("auth.redirect", redirect, REDIRECT_KEYS)
  const target = (key: string, fallback: string): string => {
    const value = redirect[key] === undefined ? fallback : redirect[key]
    if (!isAppPath(value))
      fail(`auth.redirect.${key} must be an app path such as ${JSON.stringify(fallback)} (got ${shown(value)})`)
    if (/[?#]/.test(value)) fail(`auth.redirect.${key} must be a path without a query or a hash (got ${shown(value)})`)
    return value
  }

  const oauth = resolveOAuth(auth.oauth)
  const webauthn = resolveWebAuthn(auth.webauthn)
  const email = resolveEmail(auth.email)
  const accessTokens = resolveAccessTokens(auth.accessTokens)

  return {
    redirect: { login: target("login", "/login"), home: target("home", "/") },
    oauth,
    webauthn,
    email,
    ...(accessTokens === undefined ? {} : { accessTokens }),
    loadStrategy: loadStrategy as ResolvedAuthOptions["loadStrategy"],
    session: {
      name,
      ...(password === undefined ? {} : { password: password as ResolvedAuthOptions["session"]["password"] }),
      maxAge,
      ...(idleTimeout === undefined ? {} : { idleTimeout }),
      ...(storage === false ? {} : { storage }),
      cookie: cookie as ResolvedAuthOptions["session"]["cookie"],
    },
  }
}
