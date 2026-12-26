import { PRINCIPAL_HEADER } from "../../app/authz.ts"
import { createError } from "../../app/error.ts"
import {
  decisionOf,
  formatUid,
  type ActionName,
  type AuthzDecisions,
  type EntityRef,
  type ResourceOf,
} from "../../shared/authz.ts"
import { isPrerender } from "../../shared/prerender.ts"
import { markNoStore } from "../cache.ts"
import { requestStore } from "../context.ts"
import { flushSignedCookies, withSetCookies } from "../cookie.ts"
import { createEvent, eventInternals, runtimeInfo, type HamurEvent } from "../event.ts"
import { clearMemo } from "../memo.ts"
import { SAFE_METHODS } from "../origin.ts"
import { flushSessions, withSessionHeaders } from "../session.ts"
import { callerOf, linkRequest } from "../telemetry/request-id.ts"
import { canEach } from "./authorize.ts"
import { hasAuthz, principals } from "./define.ts"

const MAX_DECISIONS = 1000
/** How many milliseconds a finished answer waits for the principal it names. */
const MAX_WAIT = 1000

const exposed = new WeakMap<HamurEvent, AuthzDecisions>()
const asked = new WeakMap<HamurEvent, Set<string>>()
/** What the server's `can` last answered `false` to for want of a decision. */
const missed = new WeakMap<HamurEvent, Set<string>>()

const keyOf = (uid: string, action: string) => `${action} ${uid}`

function added(sets: WeakMap<HamurEvent, Set<string>>, event: HamurEvent): Set<string> {
  let set = sets.get(event)
  if (!set) sets.set(event, (set = new Set()))
  return set
}

/** Puts what the request's principal may do into its answer, for the client's `can`. */
export async function exposeDecisions<A extends ActionName>(
  event: HamurEvent,
  actions: readonly A[],
  resources: readonly EntityRef<ResourceOf<A>>[],
): Promise<void> {
  if (!actions.length || !resources.length || isPrerender(event.request)) return
  const keys = added(asked, event)
  for (const resource of resources) for (const action of actions) keys.add(keyOf(formatUid(resource), action))
  if (keys.size > MAX_DECISIONS)
    throw createError({
      status: 500,
      message: `exposeDecisions: an answer carries at most ${MAX_DECISIONS} decisions (got ${keys.size}); expose fewer actions or page the list`,
    })
  // The entities read for the handler's own check are older than what the handler wrote.
  if (!SAFE_METHODS.has(event.request.method)) clearMemo(event)
  const principal = await principalOf(event)
  const answers = await Promise.all(actions.map((action) => canEach(event, action, resources)))
  let record = exposed.get(event)
  if (record?.principal !== principal) record = undefined
  if (!record) exposed.set(event, (record = { principal, decisions: {} }))
  for (const [at, action] of actions.entries())
    for (const [index, resource] of resources.entries())
      (record.decisions[formatUid(resource)] ??= {})[action] = answers[at]![index] ? 1 : 0
}

/** Everyone the request acts as, one principal per owner of policies. */
async function principalOf(event: HamurEvent): Promise<string | null> {
  return (await principals(event)).map(formatUid).join(" ") || null
}

/** Who the request acts as now that its handler ran, which may have logged someone in or out; `undefined` when the resolver throws. */
async function principalAfter(event: HamurEvent): Promise<string | null | undefined> {
  if (!SAFE_METHODS.has(event.request.method)) clearMemo(event)
  return principalOf(event).catch(() => undefined)
}

/** The decisions for the answer of `event`, which no cache may then keep; those of a principal it no longer acts as are dropped. */
export async function exposedDecisions(event: HamurEvent): Promise<{ decisions?: AuthzDecisions }> {
  const record = exposed.get(event)
  if (!record) return {}
  if (record.principal !== (await principalAfter(event))) {
    exposed.delete(event)
    return {}
  }
  markNoStore(event)
  return { decisions: record }
}

/** The decisions for the page's payload, without those the render asked for before they were made, so the hydration answers the same. */
export function payloadDecisions(event: HamurEvent): AuthzDecisions | undefined {
  const record = exposed.get(event)
  if (!record) return undefined
  markNoStore(event)
  const misses = missed.get(event)
  const decisions: AuthzDecisions["decisions"] = {}
  for (const [uid, actions] of Object.entries(record.decisions))
    for (const [action, decision] of Object.entries(actions))
      if (!misses?.has(keyOf(uid, action))) (decisions[uid] ??= {})[action] = decision
  return { principal: record.principal, decisions }
}

/** The `can` of `hamur/app` in a server render; `undefined` outside a request. */
export function renderedDecision(action: string, uid: string): boolean | undefined {
  const event = requestStore()?.event
  if (!event) return undefined
  const decision = decisionOf(exposed.get(event), action, uid)
  const misses = added(missed, event)
  if (decision === undefined) misses.add(keyOf(uid, action))
  else misses.delete(keyOf(uid, action))
  return decision === 1
}

/** The event of a next request from a browser that got the `set-cookie` `lines`: no memo, session or middleware of `event` answers for it. */
function nextRequest(event: HamurEvent, lines: readonly string[]): HamurEvent {
  const { url, method } = event.request
  const headers = new Headers(event.request.headers)
  const cookie = withSetCookies(headers.get("cookie"), lines)
  if (cookie === null) headers.delete("cookie")
  else headers.set("cookie", cookie)
  const next = createEvent(new Request(url, { method, headers }), {
    params: event.params,
    runtime: runtimeInfo(event),
    waitUntil: (promise) => event.waitUntil(promise),
  })
  Object.assign(eventInternals(next), {
    ...eventInternals(event),
    answer: {},
    memo: undefined,
    rawBody: undefined,
    bodyUse: undefined,
    deadline: undefined,
    functionFailure: undefined,
    stage: undefined,
    masks: undefined,
    notes: undefined,
    sessionsEnded: undefined,
  })
  linkRequest(next.request, event)
  return next
}

/**
 * An answer that sets a cookie, which may log someone in or out, with `x-hamur-principal` and the cookies the resolver set
 * for it. The header names no one when the resolver throws or is slow, so no decision outlives a logout.
 */
export function withPrincipal(event: HamurEvent, response: Response): Response | Promise<Response> {
  const { request } = event
  if (!hasAuthz() || SAFE_METHODS.has(request.method)) return response
  const lines = response.headers.getSetCookie()
  // The cookies of an in-process call are its caller's to send, and a principal resolver may itself make one.
  if (!lines.length || callerOf(request)) return response
  return naming(event, response, lines)
}

async function naming(event: HamurEvent, response: Response, lines: string[]): Promise<Response> {
  let next: HamurEvent | undefined
  let named = ""
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    next = nextRequest(event, lines)
    const principal = await Promise.race([
      resolvedWithCookies(next),
      new Promise<null>((resolve) => (timer = setTimeout(resolve, MAX_WAIT, null))),
    ])
    named = encodeURIComponent(principal ?? "")
  } catch {
  } finally {
    clearTimeout(timer)
  }
  const set = next?.response.headers.getSetCookie() ?? []
  return withSessionHeaders(response, [...set.map((line) => ["set-cookie", line] as const), [PRINCIPAL_HEADER, named]])
}

async function resolvedWithCookies(event: HamurEvent): Promise<string | null> {
  try {
    return await principalOf(event)
  } finally {
    await flushSignedCookies(event)
    await flushSessions(event)
  }
}
