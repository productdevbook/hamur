import type { IncomingMessage } from "node:http"
import type { CdnPurgeConfig } from "../config/types.ts"
import {
  markPlatformKept,
  setCdnPurge,
  setIsrRevalidator,
  type CdnPurge,
  type IsrRevalidation,
} from "../server/cache.ts"
import { requestStore } from "../server/context.ts"
import { setDraftBypass } from "../server/draft-mode.ts"
import { reportError, useLogger } from "../server/event.ts"
import { appAccessRuleOf } from "../server/file-access.ts"
import { getRouteRules } from "../server/route-rules.ts"
import { setQueueSender, settleTask, type QueueMessage } from "../server/task.ts"
import { isrSeconds } from "../shared/route-rules.ts"
import { requireNode } from "../shared/runtimes.ts"
import { parse } from "../shared/serialize.ts"
import { stripBase } from "../shared/url.ts"
import type { AppHandler } from "./bun.ts"
import { postPurge, purgeSecret } from "./cdn-purge.ts"
import { nodeListener } from "./node.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2163 } from "../shared/diagnostics/server/HAMUR_E2163.ts"
import { HAMUR_E2164 } from "../shared/diagnostics/server/HAMUR_E2164.ts"
import { HAMUR_E2165 } from "../shared/diagnostics/server/HAMUR_E2165.ts"
import { HAMUR_W2042 } from "../shared/diagnostics/server/HAMUR_W2042.ts"
import { HAMUR_W2043 } from "../shared/diagnostics/server/HAMUR_W2043.ts"

type VercelContext = {
  waitUntil?: (promise: Promise<unknown>) => void
  headers?: Record<string, string | string[] | undefined>
}
type RequestContext = { get?: () => VercelContext | undefined }

function vercelContext(): VercelContext | undefined {
  return (globalThis as Record<symbol, RequestContext | undefined>)[Symbol.for("@vercel/request-context")]?.get?.()
}

function waitUntilOf(): ((promise: Promise<unknown>) => void) | undefined {
  const waitUntil = vercelContext()?.waitUntil
  return waitUntil ? (promise) => waitUntil(promise) : undefined
}

export const firstAddress = (header: string | null | undefined) => header?.split(",")[0]?.trim() || undefined

function clientAddress(req: IncomingMessage): string | undefined {
  const header = req.headers["x-real-ip"]
  return firstAddress(Array.isArray(header) ? header[0] : header)
}

const env = (): Record<string, string | undefined> => globalThis.process?.env ?? {}
const hamurLog = () => useLogger().child({ name: "hamur" })

const REGION = /^[a-z]{2,5}[0-9]{1,2}$/
const V1 = "com.vercel.queue.v1beta"
const V2 = "com.vercel.queue.v2beta"
/** The lease the consumer asks for and renews, in seconds: `@vercel/queue`'s default. */
const LEASE = 300
const LEASE_LOST = new Set([400, 401, 403, 404, 409])

function region(given?: string): string {
  const value = given ?? env().VERCEL_REGION ?? "iad1"
  if (!REGION.test(value)) throw new DiagnosticError(HAMUR_E2163, { value: JSON.stringify(value) })
  return value
}

function topicURL(regionCode: string, topic: string, ...path: string[]): string {
  return `https://${regionCode}.vercel-queue.com/api/v3/topic/${[topic, ...path].map(encodeURIComponent).join("/")}`
}

/** The OIDC token as `@vercel/oidc` finds it: the invocation's `x-vercel-oidc-token` header, which is where a deployment has it, else `VERCEL_OIDC_TOKEN`, which `vercel env pull` writes for local use. */
function queueHeaders(request?: Request): Headers {
  const header = vercelContext()?.headers?.["x-vercel-oidc-token"]
  const token =
    request?.headers.get("x-vercel-oidc-token") ??
    (Array.isArray(header) ? header[0] : header) ??
    env().VERCEL_OIDC_TOKEN
  if (!token) throw new DiagnosticError(HAMUR_E2164, {})
  const headers = new Headers({ authorization: `Bearer ${token}` })
  const deployment = env().VERCEL_DEPLOYMENT_ID
  if (deployment) headers.set("vqs-deployment-id", deployment)
  return headers
}

async function refused(response: Response, what: string): Promise<Error> {
  const text = (await response.text()).trim()
  return new Error(`Vercel Queues refused ${what}: ${response.status}${text ? ` ${text}` : ""}`)
}

async function publish(topic: string, message: QueueMessage, delay: number): Promise<void> {
  const headers = queueHeaders()
  headers.set("content-type", "application/json")
  if (delay > 0) headers.set("vqs-delay-seconds", String(delay))
  const response = await fetch(topicURL(region(), topic), { method: "POST", headers, body: JSON.stringify(message) })
  if (!response.ok) throw await refused(response, `the message to topic ${JSON.stringify(topic)}`)
  await response.body?.cancel()
}

interface Delivery {
  topic: string
  group: string
  messageId: string
  region: string
  receiptHandle?: string
  deadline?: number
  body?: string
}

class CallbackError extends Error {}

/** The push callback as `@vercel/queue` 0.11 reads it: binary-mode `ce-*` headers (v2beta), the payload inline when a receipt handle comes with it, or a structured v1beta CloudEvent naming the message. */
async function delivery(request: Request): Promise<Delivery> {
  const type = request.headers.get("ce-type")
  if (type === V2) {
    const [topic, group, messageId] = ["ce-vqsqueuename", "ce-vqsconsumergroup", "ce-vqsmessageid"].map((name) =>
      request.headers.get(name),
    )
    if (!topic || !group || !messageId)
      throw new CallbackError(
        "Missing required CloudEvent headers ce-vqsqueuename, ce-vqsconsumergroup and ce-vqsmessageid",
      )
    const regionCode = request.headers.get("ce-vqsregion") ?? undefined
    if (regionCode !== undefined && !REGION.test(regionCode))
      throw new CallbackError(`Invalid ce-vqsregion header: ${JSON.stringify(regionCode)}`)
    const receiptHandle = request.headers.get("ce-vqsreceipthandle")
    if (!receiptHandle) return { topic, group, messageId, region: region(regionCode) }
    const deadline = Date.parse(request.headers.get("ce-vqsvisibilitydeadline") ?? "")
    return {
      topic,
      group,
      messageId,
      region: region(regionCode),
      receiptHandle,
      body: await request.text(),
      ...(Number.isNaN(deadline) ? {} : { deadline }),
    }
  }
  if (!request.headers.get("content-type")?.includes("application/cloudevents+json"))
    throw new CallbackError("Invalid content type: expected 'application/cloudevents+json'")
  const event = (await request.json().catch(() => undefined)) as
    { type?: unknown; data?: Record<string, unknown> } | undefined
  if (event?.type !== V1 || typeof event.data !== "object" || event.data === null)
    throw new CallbackError(`Invalid CloudEvent: expected type '${V1}' with data`)
  const { queueName, consumerGroup, messageId } = event.data
  if (typeof queueName !== "string" || typeof consumerGroup !== "string" || typeof messageId !== "string")
    throw new CallbackError("Missing required CloudEvent data fields queueName, consumerGroup and messageId")
  return { topic: queueName, group: consumerGroup, messageId, region: region() }
}

async function firstPart(response: Response): Promise<{ headers: Headers; body: string } | undefined> {
  const match = /boundary=(?:"([^"]+)"|([^;\s]+))/i.exec(response.headers.get("content-type") ?? "")
  const text = await response.text()
  if (!match) return undefined
  const delimiter = `--${match[1] ?? match[2]}`
  const start = text.indexOf(delimiter)
  if (start === -1 || text.startsWith("--", start + delimiter.length)) return undefined
  const part = text.slice(text.indexOf("\n", start) + 1)
  const end = part.indexOf(`\n${delimiter}`)
  const content = (end === -1 ? part : part.slice(0, end)).replace(/\r$/, "")
  const split = /\r?\n\r?\n/.exec(content)
  if (!split) return undefined
  const headers = new Headers()
  for (const line of content.slice(0, split.index).split(/\r?\n/)) {
    const colon = line.indexOf(":")
    if (colon > 0) headers.append(line.slice(0, colon).trim(), line.slice(colon + 1).trim())
  }
  return { headers, body: content.slice(split.index + split[0].length) }
}

type Leased = Required<Pick<Delivery, "receiptHandle" | "body">>

async function receive(target: Delivery, headers: Headers): Promise<Leased | undefined> {
  const request = new Headers(headers)
  request.set("accept", "multipart/mixed")
  request.set("vqs-visibility-timeout-seconds", String(LEASE))
  const response = await fetch(
    topicURL(target.region, target.topic, "consumer", target.group, "id", target.messageId),
    { method: "POST", headers: request },
  )
  if (response.status === 409 || response.status === 410) {
    await response.body?.cancel()
    return undefined
  }
  if (!response.ok) throw await refused(response, `receiving message ${target.messageId}`)
  const part = await firstPart(response)
  const receiptHandle = part?.headers.get("vqs-receipt-handle")
  if (!part || !receiptHandle)
    throw new Error(`Vercel Queues answered message ${target.messageId} without a receipt handle`)
  return { receiptHandle, body: part.body }
}

/** `@vercel/queue`'s renewal: every `min(60, max(10, lease / 5))` seconds, the first before the pushed deadline; it ends on the codes that say the lease is lost or the call is wrong, any other failure is tried again after 3 s. */
function keepLease(target: Delivery, leased: Leased, headers: Headers): () => void {
  const interval = (seconds: number) => Math.min(60, Math.max(10, seconds / 5)) * 1000
  const remaining = target.deadline === undefined ? LEASE : (target.deadline - Date.now()) / 1000
  let timer: ReturnType<typeof setTimeout> | undefined
  let running = true
  const extend = async () => {
    if (!running) return
    const request = new Headers(headers)
    request.set("content-type", "application/json")
    try {
      const response = await fetch(
        topicURL(target.region, target.topic, "consumer", target.group, "lease", leased.receiptHandle),
        {
          method: "PATCH",
          headers: request,
          body: JSON.stringify({ visibilityTimeoutSeconds: LEASE }),
        },
      )
      if (LEASE_LOST.has(response.status)) {
        hamurLog().warn(await refused(response, `extending the lease of message ${target.messageId}`))
        return
      }
      await response.body?.cancel()
      if (running) timer = setTimeout(extend, response.ok ? interval(LEASE) : 3000)
    } catch {
      if (running) timer = setTimeout(extend, 3000)
    }
  }
  timer = setTimeout(extend, remaining > 0 ? interval(remaining) : 0)
  return () => {
    running = false
    clearTimeout(timer)
  }
}

function taskMessage(body: string): { task: string; payload: unknown } | undefined {
  try {
    const { task, payload } = JSON.parse(body) as Record<string, unknown>
    if (typeof task !== "string" || typeof payload !== "string") return undefined
    return { task, payload: parse(payload) }
  } catch {
    return undefined
  }
}

const answer = (status: number, body: Record<string, string>) => Response.json(body, { status })

async function consume(request: Request): Promise<Response> {
  let target: Delivery
  try {
    target = await delivery(request)
  } catch (error) {
    if (!(error instanceof CallbackError)) throw error
    hamurLog().error(`Vercel Queues callback refused: ${error.message}`)
    return answer(400, { error: error.message })
  }
  const headers = queueHeaders(request)
  const leased =
    target.receiptHandle !== undefined && target.body !== undefined
      ? { receiptHandle: target.receiptHandle, body: target.body }
      : await receive(target, headers)
  if (!leased) return answer(200, { status: "skipped" })
  const run = taskMessage(leased.body)
  if (!run) {
    hamurLog().error(
      `queue ${JSON.stringify(target.topic)} message ${target.messageId} is not a task message { task, payload }`,
    )
    return answer(500, { error: "Failed to process queue message" })
  }
  const stop = keepLease(target, leased, headers)
  const waitUntil = waitUntilOf()
  let done: boolean
  try {
    done = await settleTask(run.task, run.payload, { trigger: "queue", ...(waitUntil ? { waitUntil } : {}) })
  } finally {
    stop()
  }
  if (!done) return answer(500, { error: "Failed to process queue message" })
  const response = await fetch(
    topicURL(target.region, target.topic, "consumer", target.group, "lease", leased.receiptHandle),
    { method: "DELETE", headers },
  )
  if (response.status === 404 || response.status === 409) {
    await response.body?.cancel()
    return answer(200, { status: "skipped" })
  }
  if (!response.ok) throw await refused(response, `acknowledging message ${target.messageId}`)
  await response.body?.cancel()
  return answer(200, { status: "success" })
}

export interface VercelEntryOptions {
  /** `tasks.queue`; its `name` is the Vercel Queues topic `enqueue` publishes to and `queue` consumes. */
  taskQueue?: { name: string }
  /** With an `isr` rule, the build's `bypassToken` (`HAMUR_ISR_BYPASS_TOKEN` at run time wins) and `app.baseURL`. */
  isr?: { bypassToken: string; baseURL: string }
  /** `server.cdnPurge.vercel`. */
  cdnPurge?: CdnPurgeConfig["vercel"]
}

/** Vercel takes at most 16 tags in one purge call. */
const PURGE_TAGS = 16

/** The project's purge by tag, 16 tags per call: `"expire"` deletes the tagged answers, `"stale"` marks them stale. */
export function vercelPurge({ projectId, teamId, token }: NonNullable<CdnPurgeConfig["vercel"]>): CdnPurge {
  const query = new URLSearchParams({ projectIdOrName: projectId, ...(teamId ? { teamId } : {}) })
  return async (tags, mode, fail) => {
    const url = `https://api.vercel.com/v1/edge-cache/${mode === "stale" ? "invalidate-by-tags" : "dangerously-delete-by-tags"}?${query}`
    await postPurge(
      "Vercel",
      url,
      purgeSecret(token, "server.cdnPurge.vercel.token"),
      tags,
      PURGE_TAGS,
      (batch) => ({ tags: batch }),
      fail,
    )
  }
}

const ISR_ROUTE_PARAM = "__isr_route"

function underIsr(path: string | undefined): path is string {
  if (path === undefined) return false
  try {
    return isrSeconds(getRouteRules({ method: "GET", path })) !== undefined
  } catch {
    return false
  }
}

/** The raw `__isr_route` value of a query, as Vercel's route wrote it, and the query without it. */
function splitIsrParam(search: string): { raw?: string; rest: string } {
  const pieces = search
    .replace(/^\?/, "")
    .split("&")
    .filter((piece) => piece !== "")
  const named = (piece: string) => piece === ISR_ROUTE_PARAM || piece.startsWith(`${ISR_ROUTE_PARAM}=`)
  const raw = pieces.find(named)?.slice(ISR_ROUTE_PARAM.length + 1)
  return { ...(raw === undefined ? {} : { raw }), rest: pieces.filter((piece) => !named(piece)).join("&") }
}

function decodedOnce(raw: string): string | undefined {
  try {
    return decodeURIComponent(raw)
  } catch {
    return undefined
  }
}

function restorable(path: string | undefined, baseURL: string): path is string {
  // a path starting "//" would read as a host
  return (
    path !== undefined &&
    path.startsWith("/") &&
    !path.startsWith("//") &&
    underIsr(stripBase(new URL(path, "http://app").pathname, baseURL))
  )
}

/** Whether an access rule covers a pathname, as it is or with each run of slashes read as one. */
function underAccessRule(pathname: string, baseURL: string): boolean {
  const ruleOf = appAccessRuleOf()
  if (!ruleOf) return false
  return [pathname, pathname.replace(/\/{2,}/g, "/")].some((path) => {
    const below = stripBase(path, baseURL)
    return below !== undefined && ruleOf(below) !== undefined
  })
}

/**
 * A prerender function's request with its path restored from `__isr_route`, the first of the query value decoded once (Vercel
 * percent-encodes the path it captured, so `%2F` and `+` stay as the visitor sent them) and the `x-now-route-matches` header's value that
 * names a path under an `isr` rule, or as it is when neither does; the parameter never reaches the app. Vercel keeps the answer for
 * everyone, so the request is marked for that, and one for a path under an access rule is a 404 for every visitor.
 */
export function isrRequest(request: Request, baseURL: string): Request | Response {
  if (request.method !== "GET" && request.method !== "HEAD") return request
  const url = new URL(request.url)
  const { raw, rest } = splitIsrParam(url.search)
  const matches = request.headers.get("x-now-route-matches")
  const named = matches ? new URLSearchParams(matches).get(ISR_ROUTE_PARAM) : null
  url.search = rest
  const candidates = [raw === undefined ? undefined : decodedOnce(raw), named ?? undefined]
  const path = candidates.find((candidate) => restorable(candidate, baseURL))
  const asked = candidates.flatMap((candidate) => {
    if (candidate === undefined) return []
    const target = new URL(url)
    target.pathname = candidate
    return [target.pathname]
  })
  if (path !== undefined) url.pathname = path
  if ([...asked, url.pathname].some((pathname) => underAccessRule(pathname, baseURL)))
    return new Response(request.method === "HEAD" ? null : "Not Found", { status: 404 })
  return markPlatformKept(new Request(url, request))
}

/** `revalidatePath` of a concrete path and `invalidateRouteCache` under an `isr` rule send `HEAD` with `x-prerender-revalidate` to the deployment's own host. */
export function isrRevalidator({
  bypassToken,
  baseURL,
}: NonNullable<VercelEntryOptions["isr"]>): (target: IsrRevalidation) => void {
  let warned = false
  let protectedWarned = false
  const send = async (path: string) => {
    const host = env().VERCEL_URL
    if (!host) throw new DiagnosticError(HAMUR_E2165, {})
    const url = `https://${host}${baseURL.replace(/\/+$/, "")}${path}`
    const headers = new Headers({ "x-prerender-revalidate": env().HAMUR_ISR_BYPASS_TOKEN || bypassToken })
    const bypass = env().VERCEL_AUTOMATION_BYPASS_SECRET
    if (bypass) headers.set("x-vercel-protection-bypass", bypass)
    const response = await fetch(url, { method: "HEAD", headers })
    await response.body?.cancel()
    if (response.status === 401 && !bypass) {
      if (protectedWarned) return
      protectedWarned = true
      hamurLog().warn(diagnostic(HAMUR_W2042, { url }))
      return
    }
    if (!response.ok) throw new Error(`Vercel answered ${response.status} to the ISR revalidation of ${url}`)
  }
  return (target) => {
    if ("type" in target && target.type !== undefined) {
      if (warned) return
      warned = true
      hamurLog().warn(diagnostic(HAMUR_W2043, { path: JSON.stringify(target.path), type: JSON.stringify(target.type) }))
      return
    }
    const path = "url" in target ? stripBase(target.url.pathname, baseURL) : target.path
    if (!underIsr(path) || appAccessRuleOf()?.(path)) return
    const event = requestStore()?.event
    const sent = send(path).catch((error) => reportError(event, error, "cache", { handled: false }))
    if (event) event.waitUntil(sent)
    else waitUntilOf()?.(sent)
  }
}

/** The vercel preset entry (the address is the first `x-real-ip` value, which Vercel sets; the socket peer is its proxy): a Node function `(req, res)` for `__hamur.func` with the web form `fetch`, which Vercel's Node launcher prefers and prerender and imports call, both restoring an ISR path in a prerender function and passing `waitUntil`; `queue` is the Node function of the Vercel Queues consumer. `waitUntil` is the platform's, read from its request context on every request. */
export function vercelHandler(handler: AppHandler, options: VercelEntryOptions = {}): AppHandler {
  const { isr, cdnPurge } = options
  setCdnPurge(cdnPurge && vercelPurge(cdnPurge), () => (cdnPurge ? "ready" : "no-credentials"))
  if (isr) setIsrRevalidator(isrRevalidator(isr))
  setDraftBypass(isr && (() => env().HAMUR_ISR_BYPASS_TOKEN || isr.bypassToken))
  const topic = options.taskQueue?.name
  if (topic) setQueueSender((message, delay) => publish(topic, message, delay))
  return {
    ...handler,
    fetch: async (request, platform) => {
      const asked = isr && env().HAMUR_VERCEL_ISR === "1" ? isrRequest(request, isr.baseURL) : request
      return asked instanceof Response ? asked : handler.fetch(asked, { waitUntil: waitUntilOf(), ...platform })
    },
  }
}

/** The vercel preset entry (the address is the first `x-real-ip` value, which Vercel sets; the socket peer is its proxy): a Node function `(req, res)` for `__hamur.func` with the web form `fetch`, which Vercel's Node launcher prefers and prerender and imports call, both restoring an ISR path in a prerender function and passing `waitUntil`; `queue` is the Node function of the Vercel Queues consumer. `waitUntil` is the platform's, read from its request context on every request. */
export default function serve(handler: AppHandler, options: VercelEntryOptions = {}) {
  requireNode()
  const withContext = vercelHandler(handler, options)
  const consumer: AppHandler = {
    ...handler,
    fetch: async (request) => {
      try {
        return await consume(request)
      } catch (error) {
        hamurLog().error(error)
        return answer(500, { error: "Failed to process queue message" })
      } finally {
        await handler.flush?.()
      }
    },
  }
  const fetch: AppHandler["fetch"] = (request, platform) =>
    withContext.fetch(request, { address: firstAddress(request.headers.get("x-real-ip")), ...platform })
  return Object.assign(nodeListener(withContext, { address: clientAddress }), { fetch, queue: nodeListener(consumer) })
}
