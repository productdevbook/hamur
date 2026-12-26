import { currentOf, type RequestInput } from "../../shared/request-input.ts"
import { ask } from "../answer-mask.ts"
import { requestStore, type CallRun } from "../context.ts"
import { inputOf, eventInternals, type HamurEvent } from "../event.ts"

/** The header each platform sets itself and a client cannot forge there. */
export const PLATFORM_REQUEST_ID_HEADERS: Readonly<Record<string, string>> = {
  cloudflare: "cf-ray",
  vercel: "x-vercel-id",
  netlify: "x-nf-request-id",
}

export const DEFAULT_REQUEST_ID_HEADER = "x-request-id"

const VALID = /^[A-Za-z0-9._:@/+=-]{1,200}$/

const callers = new WeakMap<Request, HamurEvent>()

/** An in-process call of the request-bound fetch: the inner event takes the caller's id. */
export function linkRequest(request: Request, caller: HamurEvent): void {
  callers.set(request, caller)
}

/** The event of the request an in-process call or a cache fork was made for, `undefined` for a request from outside. */
export function callerOf(request: RequestInput): HamurEvent | undefined {
  const current = currentOf(request)
  return current && callers.get(current)
}

/** The event, then each event it was forked or called in-process for, outermost last. */
export function callerChain(event: HamurEvent): HamurEvent[] {
  const chain: HamurEvent[] = []
  for (let at: HamurEvent | undefined = event; at && !chain.includes(at); at = callerOf(inputOf(at))) chain.push(at)
  return chain
}

/** The events the code running now was forked or called in process for, up to `event` and without it; none when it does not run for `event`. */
export function runningFor(event: HamurEvent): HamurEvent[] {
  const current = requestStore()?.event
  if (!current || current === event) return []
  const chain = callerChain(current)
  const end = chain.indexOf(event)
  return end === -1 ? [] : chain.slice(0, end)
}

/** What made an in-process request of the build: its event, and the runs its code belonged to. */
interface Asker {
  event: HamurEvent
  runs: CallRun[]
}

const askers = new WeakMap<Request, Asker>()

/** Notes what made an in-process request, one that takes nothing from its caller too; only for the build, which lists the checks behind a read. */
export function linkAsker(request: Request, asker: Asker): void {
  askers.set(request, asker)
}

export function askerOf(request: Request): Asker | undefined {
  return askers.get(request)
}

/** The request an event goes on with, such as a rewrite's target, stays a call of the caller `from` was made by. */
export function keepCaller(from: Request, to: Request): void {
  const caller = callers.get(from)
  if (caller) callers.set(to, caller)
  const asker = askers.get(from)
  if (asker) askers.set(to, asker)
}

/** The header name the event's handler reads and answers. */
export function requestIdHeader(event: HamurEvent): string {
  return eventInternals(event).settings.telemetry?.requestIdHeader ?? DEFAULT_REQUEST_ID_HEADER
}

/** The id when something already read it, else `undefined`; makes none. */
export function peekRequestId(event: HamurEvent): string | undefined {
  return eventInternals(event).requestId
}

function trusted(value: string | null): string | undefined {
  return value !== null && VALID.test(value) ? value : undefined
}

function fromRequest(event: HamurEvent): string | undefined {
  const state = eventInternals(event)
  const input = inputOf(event)
  const { headers } = input
  const caller = callerOf(input)
  if (caller) return getRequestId(caller)
  if (state.settings.trustProxy) {
    const id = trusted(headers.get(requestIdHeader(event)))
    if (id) return id
  }
  const platform = PLATFORM_REQUEST_ID_HEADERS[event.runtime.name]
  return platform ? trusted(headers.get(platform)) : undefined
}

/** Made on first read, then fixed for the event. */
export function getRequestId(event: HamurEvent): string {
  const state = eventInternals(event)
  if (state.requestId !== undefined) return state.requestId
  ask(event, "request id")
  return (state.requestId = fromRequest(event) ?? crypto.randomUUID())
}
