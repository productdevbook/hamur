import type { EnvRef } from "hamur"
import { createError, useEvent, useLogger, type HamurEvent } from "hamur/server"
import { DiagnosticError } from "hamur/server/internal"
import { isAppPath } from "../app-path.ts"
import { POLAR_VERSION } from "../polar-fields.ts"
import type { PolarServer } from "../types.ts"
import { secretValue } from "./secrets.ts"
import { HAMUR_E7201 } from "../diagnostics/HAMUR_E7201.ts"
import { HAMUR_E7214 } from "../diagnostics/HAMUR_E7214.ts"
import { HAMUR_E7215 } from "../diagnostics/HAMUR_E7215.ts"
import { HAMUR_E7216 } from "../diagnostics/HAMUR_E7216.ts"
import { HAMUR_E7217 } from "../diagnostics/HAMUR_E7217.ts"
import { HAMUR_E7218 } from "../diagnostics/HAMUR_E7218.ts"
import { HAMUR_E7226 } from "../diagnostics/HAMUR_E7226.ts"
import { HAMUR_E7227 } from "../diagnostics/HAMUR_E7227.ts"

export type PolarMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE"

type QueryValue = string | number | boolean

export interface PolarRequestOptions {
  params?: Record<string, string>
  /** Sent as JSON. */
  body?: unknown
  /** An array is sent as one parameter for each value; `undefined` is left out. */
  query?: Record<
    string,
    QueryValue | readonly QueryValue[] | Record<string, QueryValue | readonly QueryValue[]> | null | undefined
  >
}

/** Which Polar to call: the variable that holds its token, or the function that answers in its place. */
export type PolarAccess =
  | {
      server: "production" | "sandbox"
      accessToken: EnvRef | undefined
      /** The values of `app/env.ts` in a process that is no server, such as a command. */
      env?: Readonly<Record<string, unknown>>
    }
  | {
      server: "fake"
      /** `undefined` for a request the fake has no answer to. */
      answer(request: Request): Promise<Response | undefined>
    }

/** What a test replaces. */
export interface PolarDeps {
  fetch(url: string, init: RequestInit): Promise<Response>
  sleep(ms: number): Promise<void>
  /** A signal that aborts after `ms`. */
  timeout(ms: number): AbortSignal
  /** The milliseconds of a clock that nobody sets. */
  now(): number
}

/**
 * Polar's no to a call it understood, such as an order that does not exist. Only `detail` holds Polar's text, which may
 * repeat what was sent; the message, which a log writes, has the status and the type.
 */
export class PolarRefusedError extends Error {
  readonly status: number
  /** Polar's name of the error, such as `ResourceNotFound`; a 422 for a wrong value has none. */
  readonly type: string | undefined
  readonly detail: unknown

  constructor(request: string, status: number, type: string | undefined, detail: unknown) {
    super(`Polar refused ${request} (${status}${type ? ` ${type}` : ""})`)
    this.name = "PolarRefusedError"
    this.status = status
    this.type = type
    this.detail = detail
  }
}

/** Polar's answer, or a refusal that only the caller knows the meaning of, such as a customer that does not exist. */
export type PolarAnswer = {
  /**
   * By Polar's clock, a time no later than it began to answer: what changed after that may not be in the answer. The state of a
   * customer can lack what changed some seconds before too, since Polar answers it out of a cache.
   */
  at: Date | undefined
} & ({ ok: true; data: unknown } | { ok: false; status: number; type: string | undefined; detail: unknown })

export type PolarRefusal = Extract<PolarAnswer, { ok: false }>

/** `callPolar` of the server the module talks to. */
export type PolarCall = (method: PolarMethod, path: string, options?: PolarRequestOptions) => Promise<PolarAnswer>

/** The error of a refusal that the caller has no answer of its own to. */
export const refused = (method: PolarMethod, path: string, { status, type, detail }: PolarRefusal): PolarRefusedError =>
  new PolarRefusedError(`${method} ${shownPath(path)}`, status, type, detail)

/** Whether what the path names does not exist; a 404 without this type is of a path Polar does not have. */
export const isMissing = ({ status, type }: PolarRefusal): boolean => status === 404 && type === "ResourceNotFound"

/** Whether a 422 is about `field` of the body. */
export const isAbout = ({ status, detail }: PolarRefusal, field: string): boolean =>
  status === 422 &&
  Array.isArray(detail) &&
  detail.some((item: unknown) => isObject(item) && Array.isArray(item.loc) && item.loc.includes(field))

const HOSTS = { production: "https://api.polar.sh", sandbox: "https://sandbox-api.polar.sh" }
const TIMEOUT = 10_000
const REPEATS = 2
const LONGEST_WAIT = 5_000
const FIRST_WAIT = 500
/** Seconds of the visitor's `Retry-After` when Polar names none. */
const VISITOR_WAIT = 10

const DEPS: PolarDeps = {
  fetch: (url, init) => fetch(url, init),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  timeout: (ms) => AbortSignal.timeout(ms),
  now: () => performance.now(),
}

const HOLDS_AN_ID = new Set(["external", "client", "claim", "members", "customer-seats"])

/** `path` without its query, each ID in it as `<id>`: an app's customer ID may be an email address, and a client secret opens a checkout. */
export function shownPath(path: string): string {
  const segments = path.split(/[?#]/, 1)[0]!.split("/")
  return segments
    .map((segment, at) =>
      segment === "" || (/^(?:v1|[a-z][a-z_-]*)$/.test(segment) && !HOLDS_AN_ID.has(segments[at - 1]!))
        ? segment
        : "<id>",
    )
    .join("/")
}

function urlOf(host: string, path: string, query: PolarRequestOptions["query"] = {}): string {
  const url = new URL(host + path)
  function append(name: string, value: unknown) {
    for (const item of Array.isArray(value) ? value : [value])
      if (item != null) url.searchParams.append(name, String(item))
  }
  for (const [name, value] of Object.entries(query)) {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      for (const [key, item] of Object.entries(value)) append(name + "[" + key + "]", item)
    } else append(name, value)
  }
  return url.href
}

/** The access token, checked here because the error of `Headers` repeats a value it refuses. */
export function tokenOf(ref: EnvRef | undefined, env?: Readonly<Record<string, unknown>>): string {
  if (!ref)
    throw new DiagnosticError(HAMUR_E7201, {
      subject: "polar.accessToken",
      expected: 'env("NAME")',
      shown: "undefined",
    })
  const value = secretValue("accessToken", ref, env)
  const token = typeof value === "string" ? value.trim() : ""
  if (!/^[\x21-\x7e]+$/.test(token))
    throw new DiagnosticError(HAMUR_E7201, {
      subject: "polar.accessToken",
      expected: "a token without spaces, of ASCII characters",
      shown: typeof value === "string" ? `a text of ${value.length} characters` : typeof value,
    })
  return token
}

/** The milliseconds of `Retry-After`, seconds or a date. */
function retryAfter(response: Response): number | undefined {
  const value = response.headers.get("retry-after")?.trim()
  if (!value) return undefined
  const wait = /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value) - Date.now()
  return Number.isFinite(wait) ? Math.max(0, wait) : undefined
}

/** The `Date` of an answer, which is of its end, less the `took` milliseconds since the request was sent. */
function startOf(response: Response, took: number): Date | undefined {
  const at = Date.parse(response.headers.get("date") ?? "")
  return Number.isNaN(at) ? undefined : new Date(at - Math.ceil(took))
}

function parsed(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null

const word = (value: unknown): string | undefined =>
  typeof value === "string" && /^\w{1,64}$/.test(value) ? value : undefined

/** The scopes of which the token needs one, out of `WWW-Authenticate` (RFC 6750 §3). */
function scopesOf(response: Response): string | undefined {
  const scope = /\bscope="([\w: ]+)"/.exec(response.headers.get("www-authenticate") ?? "")?.[1]
  return scope?.split(" ").filter(Boolean).join(" or ") || undefined
}

/** What Polar's text of a 422 says is wrong with a product; only the text tells them apart. */
const PRODUCT_PROBLEMS = {
  "Product does not exist.": (server: PolarServer, product: string) =>
    new DiagnosticError(HAMUR_E7217, { server, product }),
  "Product is archived.": (server: PolarServer, product: string) =>
    new DiagnosticError(HAMUR_E7226, { server, product }),
  "Product is not recurring.": (server: PolarServer, product: string) =>
    new DiagnosticError(HAMUR_E7227, { server, product }),
}

interface RefusedProduct {
  name: string
  problem: (typeof PRODUCT_PROBLEMS)[keyof typeof PRODUCT_PROBLEMS]
}

/** The external ID of a product in the `body` sent that a 422 is about, and what is wrong with it. */
function refusedProduct(detail: unknown, body: unknown): RefusedProduct | undefined {
  if (!Array.isArray(detail) || !isObject(body)) return undefined
  for (const item of detail) {
    if (!isObject(item) || typeof item.msg !== "string" || !Object.hasOwn(PRODUCT_PROBLEMS, item.msg)) continue
    const problem = PRODUCT_PROBLEMS[item.msg as keyof typeof PRODUCT_PROBLEMS]
    const loc: unknown[] = Array.isArray(item.loc) ? item.loc : []
    if (loc.includes("external_product_id") && typeof body.external_product_id === "string")
      return { name: body.external_product_id, problem }
    const at = loc.indexOf("external_products")
    if (at === -1 || !Array.isArray(body.external_products)) continue
    const index = loc[at + 1]
    const name: unknown = body.external_products[typeof index === "number" ? index : 0]
    if (typeof name === "string") return { name, problem }
  }
  return undefined
}

/** The event of the visitor who waits; a task and a server start have none. */
function visitorEvent(): HamurEvent | undefined {
  try {
    return useEvent()
  } catch {
    return undefined
  }
}

const limited = new WeakMap<object, number>()
export const retrySeconds = (error: unknown) => (isObject(error) ? limited.get(error) : undefined)

/** Whether `error` is of a call that Polar answered 429: it has too many of them now, whatever is asked. */
export const isRateLimited = (error: unknown): boolean => isObject(error) && limited.has(error)

const illegible = new WeakSet<object>()

/** Whether `error` is of an answer that Polar gave and that is not what it should be, so Polar is there. */
export const isUnreadable = (error: unknown): boolean => isObject(error) && illegible.has(error)

/** The 503 of an answer that is not what it should be. */
export function unreadable(problem: string): Error {
  const error = unavailable(problem, {})
  illegible.add(error)
  return error
}

/** The 503 of a call without an answer. The visitor reads no more than its status; the log has `problem` and Polar's error type. */
export function unavailable(problem: string, fields: { status?: number; error?: string }, wait?: number): Error {
  const cause = new DiagnosticError(HAMUR_E7218, { problem })
  const event = visitorEvent()
  useLogger(event).child({ name: "polar" }).error(cause.message, fields)
  const seconds = wait === undefined ? VISITOR_WAIT : Math.max(1, Math.ceil(wait / 1000))
  event?.response.headers.set("retry-after", String(seconds))
  const error = createError({ status: 503, cause })
  if (fields.status === 429) limited.set(error, seconds)
  return error
}

/**
 * One call to Polar. Each request has 10 seconds. A `GET` is sent up to three times after a 429, a 5xx or a lost
 * connection, any other method only after a 429, which says that nothing was done. The fake is asked once.
 */
export async function callPolar(
  access: PolarAccess,
  method: PolarMethod,
  path: string,
  { body, query, params }: PolarRequestOptions = {},
  deps: PolarDeps = DEPS,
  session?: string,
): Promise<PolarAnswer> {
  if (!isAppPath(path))
    throw new DiagnosticError(HAMUR_E7201, {
      subject: "polarRequest: path",
      expected: 'a path of Polar\'s API, such as "/v1/orders/"',
      shown: typeof path === "string" ? "another address" : typeof path,
    })
  path = path.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, name: string) => {
    const value = params && Object.hasOwn(params, name) ? params[name] : undefined
    if (typeof value !== "string" || !value || value === "." || value === "..")
      throw new DiagnosticError(HAMUR_E7201, {
        subject: "polarRequest: params." + name,
        expected: "a non-empty path segment other than . or ..",
        shown: typeof value,
      })
    return encodeURIComponent(value)
  })
  const request = `${method} ${shownPath(path)}`
  const json = body === undefined ? {} : { body: JSON.stringify(body) }
  if (access.server === "fake") {
    const response = await access.answer(
      new Request(urlOf("http://localhost", path, query), {
        method,
        ...json,
        headers: session ? { authorization: "Bearer " + session } : undefined,
      }),
    )
    if (!response)
      throw unavailable(
        `is the fake in this run, which has no answer to ${request}. Use fakePolar.answer for this call`,
        {},
      )
    const wait = retryAfter(response)
    return answerOf(response, await response.text(), { server: access.server, request, body, wait, took: 0 })
  }
  const { server, accessToken, env } = access
  const url = urlOf(HOSTS[server], path, query)
  const init: RequestInit = {
    method,
    redirect: "manual",
    headers: {
      accept: path === "/v1/orders/export" ? "text/csv" : "application/json",
      authorization: `Bearer ${session ?? tokenOf(accessToken, env)}`,
      "polar-version": POLAR_VERSION,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    ...json,
  }
  for (let sent = 0; ; sent++) {
    const pause = FIRST_WAIT * 2 ** sent
    const signal = deps.timeout(TIMEOUT)
    let response: Response
    let text: string
    let took: number
    const started = deps.now()
    try {
      response = await deps.fetch(url, { ...init, signal })
      took = deps.now() - started
      text = await response.text()
    } catch (error) {
      if (signal.aborted) throw unavailable(`did not answer ${request} in ${TIMEOUT / 1000} s`, {})
      if (method === "GET" && sent < REPEATS) {
        await deps.sleep(pause)
        continue
      }
      const code = word((error as { code?: unknown } | undefined)?.code)
      throw unavailable(`did not answer ${request}`, code ? { error: code } : {})
    }
    const { status } = response
    const wait = retryAfter(response)
    // A refund has no idempotency key. Only the caller can retry after checking the refund list.
    if (
      (status === 429 && !(method === "POST" && (path === "/v1/refunds/" || path.startsWith("/v1/customer-seats")))) ||
      (status >= 500 && method === "GET")
    ) {
      if (sent < REPEATS && (wait ?? pause) <= LONGEST_WAIT) {
        await deps.sleep(wait ?? pause)
        continue
      }
    }
    return answerOf(response, text, { server, request, body, wait, took })
  }
}

interface Sent {
  server: PolarServer
  request: string
  body: unknown
  wait: number | undefined
  /** Milliseconds from the request to the head of the answer. */
  took: number
}

function answerOf(response: Response, text: string, { server, request, body, wait, took }: Sent): PolarAnswer {
  const { status } = response
  const read = parsed(text)
  const at = startOf(response, took)
  if (response.ok) {
    if (response.headers.get("content-type")?.split(";")[0]?.toLowerCase() === "text/csv")
      return { ok: true, data: text, at }
    if (text !== "" && read === undefined) throw unavailable(`answered ${status} to ${request}`, { status })
    return { ok: true, data: read, at }
  }
  const { error, detail }: Record<string, unknown> = isObject(read) ? read : {}
  const type = word(error)
  if (status === 401) throw new DiagnosticError(HAMUR_E7214, { server: JSON.stringify(server) })
  if (status === 403 && type === "insufficient_scope") {
    const scope = scopesOf(response)
    if (scope) throw new DiagnosticError(HAMUR_E7215, { request, scope })
  }
  // Polar names the version it answered in all but the answers to one it does not have.
  if (status === 404 && response.headers.get("polar-version") !== POLAR_VERSION)
    throw new DiagnosticError(HAMUR_E7216, { version: POLAR_VERSION })
  if (status === 422) {
    const product = refusedProduct(detail, body)
    if (product) throw product.problem(server, JSON.stringify(product.name))
  }
  if (status < 400 || status === 429 || status >= 500)
    throw unavailable(`answered ${status} to ${request}`, { status, ...(type ? { error: type } : {}) }, wait)
  return { ok: false, status, type, detail, at }
}

/** `callPolar` for a caller that has no answer of its own to a refusal. */
export async function requestPolar(
  access: PolarAccess,
  method: PolarMethod,
  path: string,
  options?: PolarRequestOptions,
  deps?: PolarDeps,
): Promise<unknown> {
  const answer = await callPolar(access, method, path, options, deps)
  if (answer.ok) return answer.data
  throw refused(method, path, answer)
}
