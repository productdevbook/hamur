import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import { isActionFailure } from "../app/action.ts"
import { createError, isHamurError, type HamurError } from "../app/error.ts"
import { isRedirect } from "../app/redirect.ts"
import type { Handler } from "../app/server-function.ts"
import {
  functionInternals,
  isServerFunction,
  loadedFunction,
  readFunctionInput,
  runServerFunction,
  type HandlerOptions,
} from "../runtime/function.ts"
import { routeJson, routeReader, type SourcedInput } from "../runtime/function-route.ts"
import { createEvent, eventInternals, type HamurEvent } from "../server/event.ts"
import {
  errorJson,
  eventHandler,
  isEventHandler,
  runHandler,
  toResponse,
  type HandlerFunction,
} from "../server/handler.ts"
import { ensureFileMounts } from "./mounts.ts"

export interface MockEventOptions {
  method?: string
  headers?: HeadersInit
  body?: BodyInit | Record<string, unknown> | unknown[]
  params?: Record<string, string | string[]>
  context?: Record<string, unknown>
  runtimeConfig?: Record<string, unknown>
}

const LOCAL_ORIGIN = "http://localhost"
const JSON_TYPE = "application/json"
const BODILESS = new Set(["GET", "HEAD"])

const shown = (value: unknown) =>
  typeof value === "string" ? JSON.stringify(value) : value === null ? "null" : typeof value
const isPlain = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))

/** `over` deep-merged over `base`, plain objects key by key: how a test's `runtimeConfig` lands over the app's. */
export function merged(base: Record<string, unknown>, over: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = { ...base }
  for (const [key, value] of Object.entries(over))
    result[key] = isPlain(value) && isPlain(result[key]) ? merged(result[key], value) : value
  return result
}

function isJsonBody(body: MockEventOptions["body"]): body is Record<string, unknown> | unknown[] {
  return Array.isArray(body) || isPlain(body)
}

/** A `HamurEvent` built as the server builds one, for a handler the test calls itself. */
export function mockEvent(input: string | Request, options: MockEventOptions = {}): HamurEvent {
  const { headers, body, params, context, runtimeConfig } = options
  let request: Request
  if (typeof input === "string") {
    if (!input.startsWith("/") || input.startsWith("//"))
      throw new DiagnosticError(
        "HAMUR_E1340",
        diagnostic("HAMUR_E1340", {
          function: "mockEvent",
          problem: `needs a path such as "/api/x" or a Request (got ${shown(input)})`,
        }),
      )
  } else if (!(input instanceof Request)) {
    throw new DiagnosticError(
      "HAMUR_E1340",
      diagnostic("HAMUR_E1340", {
        function: "mockEvent",
        problem: `needs a path such as "/api/x" or a Request (got ${shown(input)})`,
      }),
    )
  }
  const method = (
    options.method ?? (body === undefined ? (typeof input === "string" ? "GET" : input.method) : "POST")
  ).toUpperCase()
  if (body !== undefined && BODILESS.has(method))
    throw new DiagnosticError(
      "HAMUR_E1340",
      diagnostic("HAMUR_E1340", { function: "mockEvent", problem: "cannot send a body with GET" }),
    )
  const sent = new Headers(typeof input === "string" ? undefined : input.headers)
  for (const [name, value] of new Headers(headers)) sent.set(name, value)
  let payload: BodyInit | undefined
  if (isJsonBody(body)) {
    payload = JSON.stringify(body)
    if (!sent.has("content-type")) sent.set("content-type", JSON_TYPE)
  } else {
    payload = body as BodyInit | undefined
  }
  if (typeof input === "string")
    request = new Request(new URL(input, LOCAL_ORIGIN), { method, headers: sent, body: payload })
  else if (options.method === undefined && headers === undefined && body === undefined) request = input
  else request = new Request(input, { method, headers: sent, body: payload })
  const event = createEvent(request, {
    params,
    runtimeConfig: merged({ public: {} }, runtimeConfig ?? {}),
    baseURL: "/",
  })
  if (context) Object.assign(event.context, context)
  return event
}

function failed(raw: unknown, event: HamurEvent): Response {
  const error: HamurError = isHamurError(raw)
    ? createError({ status: raw.status, statusText: raw.statusText, message: raw.message, data: raw.data })
    : createError({ status: 500, cause: raw })
  return errorJson(error, event.response.headers)
}

function valueResponse(value: unknown, event: HamurEvent, status: number, label: string, strict: boolean): Response {
  const headers = new Headers(event.response.headers)
  if (isRedirect(value)) {
    headers.set("location", value.to)
    return new Response(null, { status: value.status, headers })
  }
  if (isActionFailure(value)) return valueResponse(value.data, event, value.status, label, strict)
  if (value instanceof Response || value instanceof Blob || value instanceof ReadableStream)
    return toResponse(value, event)
  if (value === null || value === undefined)
    return new Response(null, { status: status === 200 ? 204 : status, headers })
  headers.set("content-type", JSON_TYPE)
  return new Response(
    event.request.method === "HEAD"
      ? null
      : strict
        ? routeJson(value, label, undefined)
        : (JSON.stringify(value) ?? "null"),
    { status, headers },
  )
}

function functionOptions(fn: Handler<unknown, unknown>): HandlerOptions<unknown, unknown> {
  const state = functionInternals(fn) as ReturnType<typeof functionInternals> | undefined
  if (!state)
    throw new DiagnosticError(
      "HAMUR_E1340",
      diagnostic("HAMUR_E1340", {
        function: "callHandler",
        problem: "needs a handler made by defineHandler (got a server function stub with no definition here)",
      }),
    )
  const options = state.options as HandlerOptions<unknown, unknown> & { websocket?: unknown }
  if (options.websocket)
    throw new DiagnosticError(
      "HAMUR_E1340",
      diagnostic("HAMUR_E1340", {
        function: "callHandler",
        problem: `cannot call the websocket handler ${options.route ?? "of this file"}; test it against setup with a WebSocket`,
      }),
    )
  return options
}

async function callFunction(
  fn: Handler<unknown, unknown>,
  options: HandlerOptions<unknown, unknown>,
  event: HamurEvent,
): Promise<Response> {
  const { route, raw = false } = options
  let input: unknown
  let sent: SourcedInput | undefined
  if (route !== undefined) {
    const read = await routeReader(route, raw)(event, event.params)
    input = read.input
    sent = read
  } else input = await readFunctionInput(event, eventInternals(event).maxBodySize, options.form)
  let value: unknown
  try {
    value = await runServerFunction(fn, input, event, {}, undefined, sent)
  } catch (error) {
    if (!isRedirect(error) && !isActionFailure(error)) throw error
    value = error
  }
  if (raw && !isRedirect(value) && !isActionFailure(value)) return toResponse(value, event)
  const status = event.response.status === 200 ? (options.status ?? 200) : event.response.status
  return valueResponse(value, event, status, route ?? "the handler", route !== undefined)
}

/**
 * Answers `event` as the server answers one request, without a server. An HTTP error becomes its answer and any other
 * throw the masked 500; nothing is rethrown.
 */
export function callHandler(handler: (event: HamurEvent) => unknown, event: HamurEvent): Promise<Response>
export function callHandler(handler: Handler<any, any>, event: HamurEvent): Promise<Response>
export async function callHandler(
  handler: Handler<any, any> | ((event: HamurEvent) => unknown),
  event: HamurEvent,
): Promise<Response> {
  const given: unknown = handler
  const object = isEventHandler(given) ? given : undefined
  if (!object && typeof given !== "function")
    throw new DiagnosticError(
      "HAMUR_E1340",
      diagnostic("HAMUR_E1340", {
        function: "callHandler",
        problem: `needs a handler of defineHandler or a function of the event (got ${shown(given)})`,
      }),
    )
  const target = isServerFunction(given) ? await loadedFunction(given) : undefined
  const options = target ? functionOptions(target) : undefined
  await ensureFileMounts()
  try {
    if (target && options) return await callFunction(target, options, event)
    return await runHandler(object ?? eventHandler(given as HandlerFunction), event)
  } catch (raw) {
    return failed(raw, event)
  }
}
