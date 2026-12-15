/// <reference path="../../env.d.ts" />
import { baseURL, redirect as targets } from "#hamur/auth/guards"
import {
  createError,
  deleteCookie,
  getCookie,
  getRequestURL,
  getRouteRules,
  readFormData,
  setCookie,
  type HandlerContext,
  type Secret,
  type HamurEvent,
} from "hamur/server"
import {
  originCheckPasses,
  readSecret,
  sealFor,
  timingSafeEqual,
  toBase64Url,
  unsealFor,
  DiagnosticError,
} from "hamur/server/internal"
import { flowCookie } from "./cookie.ts"
import { HAMUR_E5110 } from "../../diagnostics/HAMUR_E5110.ts"
import { HAMUR_E5111 } from "../../diagnostics/HAMUR_E5111.ts"
import { HAMUR_E5114 } from "../../diagnostics/HAMUR_E5114.ts"
import { HAMUR_E5130 } from "../../diagnostics/HAMUR_E5130.ts"

/** The token endpoint's answer as the provider sent it (RFC 6749 §5.1). */
export interface OAuthTokens {
  access_token: string
  token_type: string
  expires_in?: number
  refresh_token?: string
  scope?: string
  id_token?: string
  [key: string]: unknown
}

/** A provider's `error` answer: `error` cut to `[A-Za-z0-9_.-]`, at most 64 characters. */
export interface OAuthError {
  error: string
  description?: string
}

export interface OAuthHandlerOptions {
  authorizationURL: string
  tokenURL: string
  userURL?: string
  clientId: Secret
  clientSecret?: Secret
  scope: string[]
  /** The authorization server's issuer; the callback then requires `iss` equal to it (RFC 9207). */
  issuer?: string
  /** Default `"client_secret_basic"`. */
  tokenAuth?: "client_secret_basic" | "client_secret_post" | "none"
  /** Default `"query"`; `"form_post"` takes the callback as a cross-site `POST`, declared with `method: "*"`. */
  responseMode?: "query" | "form_post"
  /** Default `true`: S256 `code_challenge` and `code_verifier` (RFC 7636). */
  pkce?: boolean
  authorizationParams?: Record<string, string>
  /** The `redirect_uri`; default the route's absolute URL. */
  redirectURL?: string
  mapUser?(profile: unknown, tokens: OAuthTokens): unknown
  onSuccess(event: HamurEvent, result: { user: unknown; tokens: OAuthTokens }): unknown
  onError?(event: HamurEvent, error: OAuthError): unknown
}

interface Flow {
  state: string
  verifier?: string
  nonce?: string
  issuer?: string
  redirectURI: string
  provider: string
  route: string
  data?: Record<string, unknown>
}

/** What a provider preset gives the engine besides its options: its name in the cookie, how it reads its client credentials, and a profile request of its own. */
export interface OAuthPresetHooks {
  provider: string
  clientId(event: HamurEvent): string
  clientSecret(event: HamurEvent, clientId: string): string | Promise<string>
  /** The scopes of the start, given the client id (Azure AD B2C asks for the client id as a scope); default `options.scope`. */
  scope?(clientId: string): string[]
  /** The name of the client id parameter in the authorize URL and the token body; default `client_id`. */
  clientIdParam?: string
  /** Sends the token request the engine built, in place of `POST tokenURL`; `params` are the callback's parameters. */
  tokenRequest?(context: {
    event: HamurEvent
    url: string
    headers: Record<string, string>
    body: URLSearchParams
    params: URLSearchParams
    data?: Record<string, unknown>
  }): Promise<Record<string, unknown>>
  /** Sends an OpenID `nonce` at the start and keeps it in the flow cookie. */
  nonce?: boolean
  /** Endpoints known only at a request (OIDC discovery), read at the start and before the code exchange only; the start's `issuer` is sealed in the flow, so its callback checks `iss` without them. */
  endpoints?(event: HamurEvent): Promise<{
    authorizationURL: string
    tokenURL: string
    issuer?: string
    tokenAuth: NonNullable<OAuthHandlerOptions["tokenAuth"]>
  }>
  /** Sends the authorization request itself (RFC 9126 pushed request) in place of the redirect carrying it. */
  authorize?(context: {
    event: HamurEvent
    params: URLSearchParams
  }): Promise<{ location: string; issuer: string; data: Record<string, unknown> }>
  /** Replaces the `GET userURL`; `params` are the callback's parameters, `nonce` the one the start sent, `data` what `authorize` sealed. */
  profile?(context: {
    event: HamurEvent
    tokens: OAuthTokens
    params: URLSearchParams
    clientId: string
    nonce?: string
    data?: Record<string, unknown>
  }): Promise<unknown>
}

export const PURPOSE = "hamur-oauth"
export const TTL = 600
export const TIMEOUT = 10_000
const PROVIDER = "custom"

export const randomToken = (): string => toBase64Url(crypto.getRandomValues(new Uint8Array(32)))
const challengeOf = async (verifier: string): Promise<string> =>
  toBase64Url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))))
/** RFC 6749 Appendix B: `application/x-www-form-urlencoded`, as a form body encodes it. */
const formEncoded = (value: string): string => new URLSearchParams([["", value]]).toString().slice(1)
export const errorCode = (value: string): string => value.replace(/[^A-Za-z0-9_.-]/g, "").slice(0, 64) || "unknown"
const errorDescription = (value: string): string => value.replace(/[\u0000-\u001f\u007f-\u009f]/g, "").slice(0, 256)

export const readOAuthSecret = (secret: Secret, name: string, caller = "oauthHandler"): string =>
  readSecret(secret, `${caller} ${name}`)

export function appPath(pathname: string): string {
  const base = baseURL.replace(/\/+$/, "")
  return base && (pathname === base || pathname.startsWith(`${base}/`)) ? pathname.slice(base.length) || "/" : pathname
}

const isFlow = (value: unknown): value is Flow =>
  typeof value === "object" &&
  value !== null &&
  ["state", "redirectURI", "provider", "route"].every(
    (key) => typeof (value as Record<string, unknown>)[key] === "string",
  ) &&
  ((value as Flow).data === undefined || (typeof (value as Flow).data === "object" && (value as Flow).data !== null))

export const noAnswer = () => createError({ status: 502, message: "OAuth provider did not answer" })
const refused = () => createError({ status: 401, message: "OAuth token request failed" })

/** A JSON object from the provider within 10 s, headers and body both; no answer in time is 502, anything but a 2xx JSON object 401. */
export async function providerJSON(
  event: HamurEvent,
  url: string,
  init: RequestInit,
  what: string,
): Promise<Record<string, unknown>> {
  let response: Response
  let text: string
  try {
    response = await fetch(url, { ...init, redirect: "manual", signal: AbortSignal.timeout(TIMEOUT) })
    text = await response.text()
  } catch {
    throw noAnswer()
  }
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    body = undefined
  }
  const record =
    typeof body === "object" && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : undefined
  if (!response.ok || !record) {
    const error = typeof record?.error === "string" ? errorCode(record.error) : undefined
    event.log
      .child({ name: "hamur" })
      .warn(`OAuth ${what} failed`, { status: response.status, ...(error ? { error } : {}) })
    throw refused()
  }
  return record
}

/** The body of a raw `GET` handler (`method: "*"` with `form_post`) that runs the authorization-code flow with PKCE and `state`. */
export function oauthHandler(options: OAuthHandlerOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return createOAuthHandler(options)
}

/** `oauthHandler` with the hooks of a provider preset. */
export function createOAuthHandler(
  options: OAuthHandlerOptions,
  hooks?: OAuthPresetHooks,
): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  const provider = hooks?.provider ?? PROVIDER
  const clientIdParam = hooks?.clientIdParam ?? "client_id"
  const readClientId = (event: HamurEvent) =>
    hooks ? hooks.clientId(event) : readOAuthSecret(options.clientId, "clientId")
  const readClientSecret = (event: HamurEvent, clientId: string) =>
    hooks ? hooks.clientSecret(event, clientId) : readOAuthSecret(options.clientSecret!, "clientSecret")
  const pkce = options.pkce ?? true
  const configuredTokenAuth = options.tokenAuth ?? "client_secret_basic"
  const formPost = options.responseMode === "form_post"
  if (!["client_secret_basic", "client_secret_post", "none"].includes(configuredTokenAuth))
    throw new DiagnosticError(HAMUR_E5110, {
      subject: "oauthHandler tokenAuth",
      expected: '"client_secret_basic", "client_secret_post" or "none"',
      shown: JSON.stringify(configuredTokenAuth),
    })
  if (options.responseMode !== undefined && !["query", "form_post"].includes(options.responseMode))
    throw new DiagnosticError(HAMUR_E5110, {
      subject: "oauthHandler responseMode",
      expected: '"query" or "form_post"',
      shown: JSON.stringify(options.responseMode),
    })
  if (configuredTokenAuth === "none" && !pkce)
    throw new DiagnosticError(HAMUR_E5111, { subject: 'oauthHandler tokenAuth "none"', requirement: "pkce" })
  if (configuredTokenAuth !== "none" && options.clientSecret === undefined)
    throw new DiagnosticError(HAMUR_E5111, {
      subject: `oauthHandler tokenAuth "${configuredTokenAuth}"`,
      requirement: "clientSecret",
    })
  if (!Array.isArray(options.scope) || !options.scope.every((entry) => typeof entry === "string"))
    throw new DiagnosticError(HAMUR_E5130, { subject: "oauthHandler scope", expected: "an array of strings" })

  return async (_input, { event }) => {
    const url = getRequestURL(event)
    const route = appPath(url.pathname)
    const cookie = await flowCookie({ dev: Boolean(import.meta.dev), protocol: url.protocol, route, formPost })
    const method = event.request.method
    let params: URLSearchParams
    let callback: boolean
    if (method === "GET") {
      params = url.searchParams
      callback = !formPost && (params.has("code") || params.has("error"))
    } else if (formPost && method === "POST") {
      params = new URLSearchParams()
      for (const [key, value] of await readFormData(event)) if (typeof value === "string") params.append(key, value)
      callback = true
    } else {
      event.response.headers.set("allow", formPost ? "GET, POST" : "GET")
      throw createError({ status: 405, message: "Method Not Allowed" })
    }
    event.response.headers.set("cache-control", "no-store")
    const redirectURI = options.redirectURL ?? `${url.origin}${url.pathname}`

    if (!callback) {
      const endpoints = hooks?.endpoints ? await hooks.endpoints(event) : undefined
      const authorizationURL = endpoints?.authorizationURL ?? options.authorizationURL
      if (formPost && !originCheckPasses(event, getRouteRules(event), new URL(authorizationURL).origin)) {
        throw new DiagnosticError(HAMUR_E5114, {
          subject: '@hamur/auth: oauthHandler with responseMode "form_post"',
          requirement: `routeRules[${JSON.stringify(route)}].originCheck.allow to list the provider's origin`,
        })
      }
      const clientId = readClientId(event)
      const state = randomToken()
      const verifier = pkce ? randomToken() : undefined
      const nonce = hooks?.nonce ? randomToken() : undefined
      const sent = new URLSearchParams(options.authorizationParams ?? {})
      sent.set("response_type", "code")
      sent.set(clientIdParam, clientId)
      sent.set("redirect_uri", redirectURI)
      const scope = hooks?.scope ? hooks.scope(clientId) : options.scope
      if (scope.length) sent.set("scope", scope.join(" "))
      sent.set("state", state)
      if (nonce) sent.set("nonce", nonce)
      if (verifier) {
        sent.set("code_challenge", await challengeOf(verifier))
        sent.set("code_challenge_method", "S256")
      }
      if (formPost) sent.set("response_mode", "form_post")
      let location: string
      let issuer = endpoints?.issuer
      let data: Record<string, unknown> | undefined
      if (hooks?.authorize) {
        const pushed = await hooks.authorize({ event, params: sent })
        ;({ location, issuer, data } = pushed)
      } else {
        const target = new URL(authorizationURL)
        for (const [key, value] of sent) target.searchParams.set(key, value)
        location = target.href
      }
      const flow: Flow = {
        state,
        ...(verifier ? { verifier } : {}),
        ...(nonce ? { nonce } : {}),
        ...(issuer === undefined ? {} : { issuer }),
        redirectURI,
        provider,
        route,
        ...(data ? { data } : {}),
      }
      setCookie(event, cookie.name, await sealFor(flow, { purpose: PURPOSE, ttl: TTL }), {
        ...cookie.options,
        maxAge: TTL,
      })
      return new Response(null, { status: 302, headers: { location } })
    }

    deleteCookie(event, cookie.name, cookie.options)
    const given = params.get("state") ?? ""
    const sealed = getCookie(event, cookie.name)
    const flow = sealed === undefined ? undefined : await unsealFor(sealed, { purpose: PURPOSE })
    if (
      !isFlow(flow) ||
      flow.route !== route ||
      flow.provider !== provider ||
      flow.redirectURI !== redirectURI ||
      !given ||
      !timingSafeEqual(flow.state, given) ||
      (hooks?.nonce && typeof flow.nonce !== "string")
    ) {
      throw createError({ status: 400, message: "Invalid OAuth state" })
    }
    const issuer = options.issuer ?? flow.issuer
    if (issuer !== undefined && params.get("iss") !== issuer)
      throw createError({ status: 400, message: "OAuth issuer mismatch" })

    const error = params.get("error")
    if (error !== null) {
      const code = errorCode(error)
      const given = params.get("error_description")
      const description = given === null ? undefined : errorDescription(given)
      event.log
        .child({ name: "hamur" })
        .warn(`OAuth provider answered error ${code}`, description === undefined ? {} : { description })
      if (options.onError)
        return options.onError(event, { error: code, ...(description === undefined ? {} : { description }) })
      throw createError({ status: 401, message: `OAuth error: ${code}` })
    }

    const code = params.get("code")
    if (!code) throw refused()
    const endpoints = hooks?.endpoints ? await hooks.endpoints(event) : undefined
    const tokenURL = endpoints?.tokenURL ?? options.tokenURL
    const tokenAuth = endpoints?.tokenAuth ?? configuredTokenAuth
    const clientId = readClientId(event)
    const body = new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: flow.redirectURI })
    if (flow.verifier) body.set("code_verifier", flow.verifier)
    const headers: Record<string, string> = {
      "content-type": "application/x-www-form-urlencoded",
      accept: "application/json",
    }
    if (tokenAuth === "client_secret_basic") {
      const secret = await readClientSecret(event, clientId)
      headers.authorization = `Basic ${btoa(`${formEncoded(clientId)}:${formEncoded(secret)}`)}`
    } else {
      body.set(clientIdParam, clientId)
      if (tokenAuth === "client_secret_post") body.set("client_secret", await readClientSecret(event, clientId))
    }
    const answer = hooks?.tokenRequest
      ? await hooks.tokenRequest({
          event,
          url: tokenURL,
          headers,
          body,
          params,
          ...(flow.data ? { data: flow.data } : {}),
        })
      : await providerJSON(event, tokenURL, { method: "POST", headers, body }, "token request")
    if (typeof answer.access_token !== "string" || answer.access_token === "") {
      event.log.child({ name: "hamur" }).warn("OAuth token request failed", {
        status: 200,
        ...(typeof answer.error === "string" ? { error: errorCode(answer.error) } : {}),
      })
      throw refused()
    }
    const tokens = answer as OAuthTokens

    let profile: unknown
    if (hooks?.profile)
      profile = await hooks.profile({
        event,
        tokens,
        params,
        clientId,
        ...(flow.nonce === undefined ? {} : { nonce: flow.nonce }),
        ...(flow.data ? { data: flow.data } : {}),
      })
    else if (options.userURL !== undefined) {
      profile = await providerJSON(
        event,
        options.userURL,
        { headers: { authorization: `Bearer ${tokens.access_token}`, accept: "application/json" } },
        "user request",
      )
    }
    const user = options.mapUser ? await options.mapUser(profile, tokens) : profile
    const value = await options.onSuccess(event, { user, tokens })
    if (value !== undefined) return value
    return new Response(null, { status: 302, headers: { location: `${baseURL.replace(/\/+$/, "")}${targets.home}` } })
  }
}
