import { isAppPath } from "./runtime/targets.ts"
import { OAUTH_PROVIDERS, providerKeys } from "./server/oauth/providers/catalog.ts"
import type { AuthLinkPurpose, ResolvedAuthOptions } from "./types.ts"
import { DiagnosticError, isEnvRef } from "hamur/kit"
import { HAMUR_E5101 } from "./diagnostics/HAMUR_E5101.ts"
import { HAMUR_E5123 } from "./diagnostics/HAMUR_E5123.ts"
import { HAMUR_E5124 } from "./diagnostics/HAMUR_E5124.ts"
import { HAMUR_E5126 } from "./diagnostics/HAMUR_E5126.ts"
import { HAMUR_E5127 } from "./diagnostics/HAMUR_E5127.ts"
import { HAMUR_E5128 } from "./diagnostics/HAMUR_E5128.ts"
import { HAMUR_E5129 } from "./diagnostics/HAMUR_E5129.ts"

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
    if (!keys.includes(key))
      throw new DiagnosticError(HAMUR_E5126, { subject: at, name: JSON.stringify(key), allowed: keys.join(", ") })
}

function seconds(at: string, value: unknown): number | undefined {
  if (value === undefined) return undefined
  if (!(typeof value === "number" && Number.isSafeInteger(value) && value >= 1))
    throw new DiagnosticError(HAMUR_E5101, {
      subject: at,
      expected: "a positive integer of seconds",
      shown: shown(value),
    })
  return value
}

/** `auth.oauth`, one object of config keys per provider preset; secret keys take the text or `env("NAME")`, and `""` is unset. */
function resolveOAuth(input: unknown): Record<string, Record<string, unknown>> {
  if (input === undefined) return {}
  if (!isObject(input))
    throw new DiagnosticError(HAMUR_E5101, { subject: "auth.oauth", expected: "an object", shown: shown(input) })
  onlyKeys("auth.oauth", input, Object.keys(OAUTH_PROVIDERS))
  const resolved: Record<string, Record<string, unknown>> = {}
  for (const [name, config] of Object.entries(input)) {
    const at = `auth.oauth.${name}`
    if (!isObject(config))
      throw new DiagnosticError(HAMUR_E5101, { subject: at, expected: "an object", shown: shown(config) })
    const { secrets } = OAUTH_PROVIDERS[name]!
    onlyKeys(at, config, providerKeys(name))
    const kept: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(config)) {
      if (value === undefined || value === "") continue
      kept[key] = value
      if (secrets.includes(key)) {
        if (typeof value !== "string" && !isEnvRef(value))
          throw new DiagnosticError(HAMUR_E5123, { subject: `${at}.${key}`, expected: 'a string or env("NAME")' })
      } else if (typeof value !== "string")
        throw new DiagnosticError(HAMUR_E5101, { subject: `${at}.${key}`, expected: "a string", shown: shown(value) })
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
  if (!isObject(input))
    throw new DiagnosticError(HAMUR_E5101, { subject: "auth.webauthn", expected: "an object", shown: shown(input) })
  onlyKeys("auth.webauthn", input, WEBAUTHN_KEYS)
  const { rpID, rpName, origins } = input
  if (rpID !== undefined && !(typeof rpID === "string" && HOST_NAME.test(rpID)))
    throw new DiagnosticError(HAMUR_E5101, {
      subject: "auth.webauthn.rpID",
      expected: 'a lowercase host name such as "example.com"',
      shown: shown(rpID),
    })
  if (rpName !== undefined && !(typeof rpName === "string" && rpName !== ""))
    throw new DiagnosticError(HAMUR_E5101, {
      subject: "auth.webauthn.rpName",
      expected: "a non-empty string",
      shown: shown(rpName),
    })
  if (origins !== undefined) {
    if (!Array.isArray(origins) || !origins.length)
      throw new DiagnosticError(HAMUR_E5101, {
        subject: "auth.webauthn.origins",
        expected: 'a non-empty array of origins such as "https://example.com"',
        shown: shown(origins),
      })
    for (const origin of origins) {
      if (!isOrigin(origin))
        throw new DiagnosticError(HAMUR_E5127, {
          subject: "auth.webauthn.origins entry",
          value: shown(origin),
          expected: 'an origin such as "https://example.com"',
        })
      const host = new URL(origin).hostname
      if (typeof rpID === "string" && host !== rpID && !host.endsWith(`.${rpID}`))
        throw new DiagnosticError(HAMUR_E5128, {
          subject: "auth.webauthn.rpID",
          value: JSON.stringify(rpID),
          expected: `the host or a parent domain of origin ${JSON.stringify(origin)}`,
        })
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
  if (!isObject(email))
    throw new DiagnosticError(HAMUR_E5101, { subject: "auth.email", expected: "an object", shown: shown(email) })
  onlyKeys("auth.email", email, Object.keys(EMAIL))
  const resolved = structuredClone(EMAIL)
  for (const purpose of Object.keys(EMAIL) as AuthLinkPurpose[]) {
    const given = email[purpose]
    if (given === undefined) continue
    const at = `auth.email.${purpose}`
    if (!isObject(given))
      throw new DiagnosticError(HAMUR_E5101, { subject: at, expected: "an object", shown: shown(given) })
    onlyKeys(at, given, EMAIL_KEYS)
    const { page } = given
    if (page !== undefined) {
      if (!isAppPath(page))
        throw new DiagnosticError(HAMUR_E5101, {
          subject: `${at}.page`,
          expected: 'an app path such as "/auth/magic-link"',
          shown: shown(page),
        })
      if (/[?#]/.test(page))
        throw new DiagnosticError(HAMUR_E5101, {
          subject: `${at}.page`,
          expected: "a path without a query or a hash",
          shown: shown(page),
        })
      resolved[purpose].page = page
    }
    for (const key of ["template", "subject"] as const) {
      const value = given[key]
      if (value === undefined) continue
      if (typeof value !== "string" || value === "")
        throw new DiagnosticError(HAMUR_E5101, {
          subject: `${at}.${key}`,
          expected: "a non-empty string",
          shown: shown(value),
        })
      resolved[purpose][key] = value
    }
    resolved[purpose].ttl = seconds(`${at}.ttl`, given.ttl) ?? resolved[purpose].ttl
  }
  return resolved
}

/** `auth.accessTokens`; whether its file exists is checked once the modules ran. */
function resolveAccessTokens(input: unknown): ResolvedAuthOptions["accessTokens"] {
  if (input === undefined) return undefined
  if (!isObject(input))
    throw new DiagnosticError(HAMUR_E5101, { subject: "auth.accessTokens", expected: "an object", shown: shown(input) })
  onlyKeys("auth.accessTokens", input, ["user"])
  const { user } = input
  if (typeof user !== "string" || user === "")
    throw new DiagnosticError(HAMUR_E5101, {
      subject: "auth.accessTokens.user",
      expected: "the path of a file",
      shown: shown(user),
    })
  return { user }
}

/** The `auth` key checked, with the defaults; a password is never printed in a message. */
export function resolveOptions(input: unknown): ResolvedAuthOptions {
  if (input !== undefined && !isObject(input))
    throw new DiagnosticError(HAMUR_E5101, { subject: "auth", expected: "an object", shown: shown(input) })
  const auth = input ?? {}
  onlyKeys("auth", auth, TOP_KEYS)
  const session = auth.session ?? {}
  if (!isObject(session))
    throw new DiagnosticError(HAMUR_E5101, { subject: "auth.session", expected: "an object", shown: shown(session) })
  onlyKeys("auth.session", session, SESSION_KEYS)

  const { password } = session
  if (password !== undefined) {
    const literal = typeof password === "string" && password.length >= MIN_PASSWORD
    if (!literal && !isEnvRef(password))
      throw new DiagnosticError(HAMUR_E5123, {
        subject: "auth.session.password",
        expected: `a string of at least ${MIN_PASSWORD} characters or env("NAME")`,
      })
  }
  const maxAge = seconds("auth.session.maxAge", session.maxAge) ?? DEFAULT_MAX_AGE
  const idleTimeout = seconds("auth.session.idleTimeout", session.idleTimeout)
  const storage = session.storage ?? false
  if (storage !== false && !(typeof storage === "string" && storage !== ""))
    throw new DiagnosticError(HAMUR_E5101, {
      subject: "auth.session.storage",
      expected: "a storage mount name or false",
      shown: shown(storage),
    })
  const cookie = session.cookie ?? {}
  if (!isObject(cookie))
    throw new DiagnosticError(HAMUR_E5101, {
      subject: "auth.session.cookie",
      expected: "an object",
      shown: shown(cookie),
    })
  for (const key of ["maxAge", "expires"])
    if (Object.hasOwn(cookie, key)) throw new DiagnosticError(HAMUR_E5129, { key })
  onlyKeys("auth.session.cookie", cookie, COOKIE_KEYS)
  for (const key of ["path", "domain"]) {
    if (cookie[key] !== undefined && typeof cookie[key] !== "string")
      throw new DiagnosticError(HAMUR_E5101, {
        subject: `auth.session.cookie.${key}`,
        expected: "a string",
        shown: shown(cookie[key]),
      })
  }
  for (const key of ["httpOnly", "secure", "partitioned"]) {
    if (cookie[key] !== undefined && typeof cookie[key] !== "boolean")
      throw new DiagnosticError(HAMUR_E5101, {
        subject: `auth.session.cookie.${key}`,
        expected: "true or false",
        shown: shown(cookie[key]),
      })
  }
  const { sameSite } = cookie
  if (sameSite !== undefined && !SAME_SITE.includes(sameSite as string))
    throw new DiagnosticError(HAMUR_E5101, {
      subject: "auth.session.cookie.sameSite",
      expected: '"lax", "strict" or "none"',
      shown: shown(sameSite),
    })
  if (sameSite === "none" && cookie.secure === false)
    throw new DiagnosticError(HAMUR_E5124, {
      subject: 'auth.session.cookie.sameSite "none"',
      requirement: "secure: true; a browser drops a SameSite=None cookie without Secure",
    })
  const hostOnly = cookie.secure !== false && (cookie.path ?? "/") === "/" && cookie.domain === undefined
  const name = session.name ?? (hostOnly ? "__Host-hamur-auth" : "hamur-auth")
  if (typeof name !== "string" || !TOKEN.test(name))
    throw new DiagnosticError(HAMUR_E5101, {
      subject: "auth.session.name",
      expected: "a cookie name",
      shown: shown(name),
    })
  if (/^__host-/i.test(name) && !hostOnly)
    throw new DiagnosticError(HAMUR_E5124, {
      subject: `auth.session.name ${JSON.stringify(name)}`,
      requirement: 'auth.session.cookie with secure, path "/" and no domain',
    })

  const loadStrategy = auth.loadStrategy ?? "server-first"
  if (!LOAD_STRATEGIES.includes(loadStrategy as string))
    throw new DiagnosticError(HAMUR_E5101, {
      subject: "auth.loadStrategy",
      expected: '"server-first", "client-only" or "none"',
      shown: shown(loadStrategy),
    })

  const redirect = auth.redirect === undefined ? {} : auth.redirect
  if (!isObject(redirect))
    throw new DiagnosticError(HAMUR_E5101, { subject: "auth.redirect", expected: "an object", shown: shown(redirect) })
  onlyKeys("auth.redirect", redirect, REDIRECT_KEYS)
  const target = (key: string, fallback: string): string => {
    const value = redirect[key] === undefined ? fallback : redirect[key]
    if (!isAppPath(value))
      throw new DiagnosticError(HAMUR_E5101, {
        subject: `auth.redirect.${key}`,
        expected: `an app path such as ${JSON.stringify(fallback)}`,
        shown: shown(value),
      })
    if (/[?#]/.test(value))
      throw new DiagnosticError(HAMUR_E5101, {
        subject: `auth.redirect.${key}`,
        expected: "a path without a query or a hash",
        shown: shown(value),
      })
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
