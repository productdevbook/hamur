/// <reference path="../../../env.d.ts" />
import { baseURL, redirect as targets } from "#hamur/auth/guards"
import {
  createError,
  deleteCookie,
  getCookie,
  getRequestURL,
  setCookie,
  type HandlerContext,
  type HamurEvent,
} from "hamur/server"
import { sealFor, timingSafeEqual, unsealFor } from "hamur/server/internal"
import { flowCookie } from "../cookie.ts"
import { appPath, noAnswer, PURPOSE, randomToken, TIMEOUT, TTL, type OAuthError } from "../handler.ts"
import { presetConfig } from "./preset.ts"

export const STEAM_ENDPOINT = "https://steamcommunity.com/openid/login"
const NS = "http://specs.openid.net/auth/2.0"
const SELECT = `${NS}/identifier_select`
const CLAIMED = /^https:\/\/steamcommunity\.com\/openid\/id\/(\d+)$/
/** OpenID 2.0 §10.1: the fields a positive assertion must sign; one left out could be edited without breaking `sig`. */
const MUST_SIGN = ["op_endpoint", "claimed_id", "identity", "return_to", "response_nonce", "assoc_handle"]
const PROVIDER = "steam"

export interface SteamUser {
  /** The SteamID64. */
  steamId: string
  claimedId: string
}

export interface SteamOptions {
  onSuccess(event: HamurEvent, result: { user: SteamUser }): unknown
  /** Called with `{ error: "cancel" }` when the user cancels at Steam. */
  onError?(event: HamurEvent, error: OAuthError): unknown
  /** The `openid.return_to` without `hamur_state`; default the route's absolute URL. */
  redirectURL?: string
}

interface SteamFlow {
  state: string
  provider: string
  route: string
  redirectURI: string
}

const isFlow = (value: unknown): value is SteamFlow =>
  typeof value === "object" &&
  value !== null &&
  ["state", "provider", "route", "redirectURI"].every(
    (key) => typeof (value as Record<string, unknown>)[key] === "string",
  )

const failed = () => createError({ status: 401, message: "Steam OpenID check failed" })

const returnTo = (redirectURI: string, state: string): string => {
  const url = new URL(redirectURI)
  url.searchParams.set("hamur_state", state)
  return url.href
}

/** The callback's `openid.*` fields in order, what is checked and what is sent back alike; OpenID 2.0 §4.1 allows each name once. */
function openidFields(params: URLSearchParams): URLSearchParams {
  const fields = new URLSearchParams()
  for (const [key, value] of params) {
    if (!key.startsWith("openid.")) continue
    if (fields.has(key)) throw failed()
    fields.append(key, value)
  }
  return fields
}

/** What the callback's assertion must hold before it is sent back to Steam; a SteamUser when it does. */
export function checkAssertion(fields: URLSearchParams, expectedReturnTo: string): SteamUser {
  if (fields.get("openid.mode") !== "id_res") throw failed()
  if (fields.get("openid.ns") !== NS) throw failed()
  if (fields.get("openid.op_endpoint") !== STEAM_ENDPOINT) throw failed()
  if (fields.get("openid.return_to") !== expectedReturnTo) throw failed()
  const claimedId = fields.get("openid.claimed_id")
  const match = claimedId === null ? null : CLAIMED.exec(claimedId)
  if (!match || fields.get("openid.identity") !== claimedId) throw failed()
  const signed = (fields.get("openid.signed") ?? "").split(",")
  if (!MUST_SIGN.every((field) => signed.includes(field))) throw failed()
  if (!fields.get("openid.sig") || !fields.get("openid.assoc_handle") || !fields.get("openid.response_nonce"))
    throw failed()
  return { steamId: match[1]!, claimedId: claimedId! }
}

/** OpenID 2.0 §11.4.2.1: every field of the assertion, in order, with only `openid.mode` replaced. */
export function verificationBody(fields: URLSearchParams): URLSearchParams {
  const body = new URLSearchParams(fields)
  body.set("openid.mode", "check_authentication")
  return body
}

async function verified(event: HamurEvent, fields: URLSearchParams): Promise<boolean> {
  let response: Response
  let text: string
  try {
    response = await fetch(STEAM_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", accept: "text/plain" },
      body: verificationBody(fields),
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT),
    })
    text = await response.text()
  } catch {
    throw noAnswer()
  }
  if (!response.ok) {
    event.log.child({ name: "hamur" }).warn("Steam check_authentication failed", { status: response.status })
    return false
  }
  return text.split(/\r?\n/).includes("is_valid:true")
}

/** Sign in with Steam, an OpenID 2.0 assertion bound to a sealed `state` in the flow cookie. */
export function oauthSteam(options: SteamOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  const config = presetConfig(PROVIDER, options as unknown as Record<string, unknown>)
  const redirectURL = typeof config.redirectURL === "string" ? config.redirectURL : undefined
  return async (_input, { event }) => {
    const url = getRequestURL(event)
    if (event.request.method !== "GET") {
      event.response.headers.set("allow", "GET")
      throw createError({ status: 405, message: "Method Not Allowed" })
    }
    event.response.headers.set("cache-control", "no-store")
    const route = appPath(url.pathname)
    const cookie = await flowCookie({ dev: Boolean(import.meta.dev), protocol: url.protocol, route, formPost: false })
    const redirectURI = redirectURL ?? `${url.origin}${url.pathname}`
    const params = url.searchParams

    if (!params.has("openid.mode") && !params.has("hamur_state")) {
      const state = randomToken()
      const flow: SteamFlow = { state, provider: PROVIDER, route, redirectURI }
      setCookie(event, cookie.name, await sealFor(flow, { purpose: PURPOSE, ttl: TTL }), {
        ...cookie.options,
        maxAge: TTL,
      })
      const target = new URL(STEAM_ENDPOINT)
      target.searchParams.set("openid.ns", NS)
      target.searchParams.set("openid.mode", "checkid_setup")
      target.searchParams.set("openid.return_to", returnTo(redirectURI, state))
      target.searchParams.set("openid.realm", new URL(redirectURI).origin)
      target.searchParams.set("openid.identity", SELECT)
      target.searchParams.set("openid.claimed_id", SELECT)
      return new Response(null, { status: 302, headers: { location: target.href } })
    }

    deleteCookie(event, cookie.name, cookie.options)
    const given = params.get("hamur_state") ?? ""
    const sealed = getCookie(event, cookie.name)
    const flow = sealed === undefined ? undefined : await unsealFor(sealed, { purpose: PURPOSE })
    if (
      !isFlow(flow) ||
      flow.route !== route ||
      flow.provider !== PROVIDER ||
      flow.redirectURI !== redirectURI ||
      !given ||
      !timingSafeEqual(flow.state, given)
    ) {
      throw createError({ status: 400, message: "Invalid OAuth state" })
    }

    const fields = openidFields(params)
    if (fields.get("openid.mode") === "cancel" && options.onError) return options.onError(event, { error: "cancel" })
    const user = checkAssertion(fields, returnTo(flow.redirectURI, flow.state))
    if (!(await verified(event, fields))) throw failed()
    const value = await options.onSuccess(event, { user })
    if (value !== undefined) return value
    return new Response(null, { status: 302, headers: { location: `${baseURL.replace(/\/+$/, "")}${targets.home}` } })
  }
}
