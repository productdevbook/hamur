import { requestOf, type RequestInput } from "../../shared/request-input.ts"
import type { AppHooks } from "../../app/hooks.ts"
import type { Logger } from "../../log/logger.ts"
import type { ErrorContext, ErrorPhase, ErrorReporter } from "../../server/error-context.ts"
import type { ServerHooks } from "../../server/plugin.ts"
import { mayRunHook, type Hooks } from "../../hooks/index.ts"
import type { errorChain, renderChain } from "../server-root.ts"
import {
  answerError,
  answeredError,
  createError,
  foreignStatus,
  reasonPhrase,
  isHamurError,
  isLocalFetchError,
  markForeign,
  type HamurError,
} from "../../app/error.ts"
import { isRewrite } from "../../app/redirect.ts"
import { isIncompleteBody } from "../../server/body.ts"
import { flushSignedCookies, hasSignedCookies } from "../../server/cookie.ts"
import { corsHeaders } from "../../server/cors.ts"
import { isDeadlineError } from "../../server/deadline.ts"
import { inputOf, eventStage, type HamurEvent } from "../../server/event.ts"
import { errorJson, prefersHtml } from "../../server/handler.ts"
import { flushSessions, hasSessionWrites, withSessionHeaders } from "../../server/session.ts"
import { getRequestId } from "../../server/telemetry/request-id.ts"
import { eventTrace, isStreamBody, markStreamBody } from "../../server/telemetry/trace.ts"
import { FetchError } from "../../shared/fetch.ts"
import {
  addError,
  hasNonce,
  isMarkedNotFound,
  isMiddlewareRedirect,
  markMiddlewareRedirect,
  markNonce,
} from "../../shared/prerender.ts"
import { stripBase } from "../../shared/url.ts"
import { runErrorChain, runRenderChain } from "../server-root.ts"
import { responseHooks, type DocumentContext } from "./document.ts"
import { defaultErrorPage, errorResponse, type ErrorPageContext } from "./error-page.ts"
import { noteNegotiated, notesOf } from "./notes.ts"
import type { PlanContext } from "./plan.ts"
import { withHeaders } from "./response.ts"
import { functionReply, type ServerFunctionContext } from "./server-function.ts"

/**
 * What an error's answer and report read: the error and render handlers, the error page, the document and server
 * function contexts, the `error` hooks and the log. It adds to `maskLogged` each error the render masked and logged.
 */
export interface ErrorsContext {
  dev: boolean
  baseURL: string
  hooks: Hooks<ServerHooks & AppHooks>
  log: { logger: Logger }
  errorStack: ((error: unknown) => Promise<string[]>) | undefined
  errorLinks: ReturnType<typeof errorChain>
  renderLinks: ReturnType<typeof renderChain>
  abortReasons: WeakSet<object>
  shownErrors: WeakSet<object>
  reportedErrors: WeakMap<object, unknown>
  /** Errors a page path answers as an API does, JSON unless the request prefers HTML. */
  apiErrors: WeakSet<object>
  maskLogged: WeakSet<object>
  documentContext: DocumentContext
  errorPageContext: ErrorPageContext
  serverFunctionContext: ServerFunctionContext
  functionIdOf: (pathname: string) => string | undefined
  answersPage: (request: RequestInput, url: URL) => boolean
  routeOf: (request: RequestInput) => string | undefined
}

/** Thrown for a request asked to fall through, whose answer is then `undefined`. */
export const FALL_THROUGH = /* @__PURE__ */ Object.freeze({})

const missingMessage = /* @__PURE__ */ reasonPhrase(404)
const missing = {
  status: 404,
  statusText: missingMessage,
  toJSON: () => ({ status: 404, message: missingMessage }),
}

/** A request list or an app's pipeline can catch the rejection from next(). Hook listeners can change during the request. */
export function defaultMiss(ctx: PlanContext): Response | undefined {
  const { context, plan, event, api } = ctx
  const { hooks, log, dev, errorLinks, renderLinks, errorPageContext } = context.errorsContext
  if (
    !plan.prepares ||
    ctx.mode.from !== "request" ||
    ctx.pass ||
    ctx.found.asksApp ||
    ctx.rule.timeout !== undefined ||
    dev ||
    errorLinks.length ||
    log.logger.enabled("debug") ||
    mayRunHook(hooks, "error")
  )
    return undefined

  if (api && !prefersHtml(ctx.request)) {
    noteNegotiated(event)
    return errorJson(missing, event.response.headers)
  }
  if (
    renderLinks.length ||
    errorPageContext.errorPage !== undefined ||
    errorPageContext.loadErrorPage ||
    mayRunHook(hooks, "page:error") ||
    mayRunHook(hooks, "render:response")
  )
    return undefined
  noteNegotiated(event)
  return defaultErrorPage(
    errorPageContext,
    event,
    { ...missing.toJSON(), url: ctx.url.pathname },
    missing.status,
    missing.statusText,
  )
}

export async function failed(
  context: ErrorsContext,
  error: unknown,
  request: RequestInput,
  event: HamurEvent,
  url: URL,
  api: boolean,
): Promise<Response> {
  const {
    dev,
    baseURL,
    errorStack,
    errorLinks,
    reportedErrors,
    apiErrors,
    documentContext,
    errorPageContext,
    serverFunctionContext,
    functionIdOf,
    answersPage,
  } = context
  noteNegotiated(event)
  if (typeof error !== "object" || error === null || !reportedErrors.has(error))
    await callErrorHook(context, error, event)
  const expired = isDeadlineError(event, error)
  if (expired && functionIdOf(url.pathname) !== undefined)
    return withHeaders(
      functionReply(serverFunctionContext, event, "error", { error }, 504, event.response.headers),
      corsHeaders(event.response.headers),
    )
  const page = async (raw: unknown) => {
    const answer = () => errorResponse(errorPageContext, url, raw, event, !isMarkedNotFound(request))
    if (!answersPage(request, url)) return answer()
    return rendered(context, event, async () => {
      const first = await answer()
      try {
        return await responseHooks(documentContext, first, event)
      } catch (hookError) {
        await report(context, hookError, event, "hook", { handled: false })
        return answer()
      }
    })
  }
  const own = async (raw: unknown) => {
    const json =
      (api || isDeadlineError(event, raw) || (typeof raw === "object" && raw !== null && apiErrors.has(raw))) &&
      !prefersHtml(requestOf(request))
    return json
      ? errorJson(
          normalizeError(context, raw),
          event.response.headers,
          dev && errorStack
            ? await errorStack(
                typeof raw === "object" && raw !== null && reportedErrors.has(raw) ? reportedErrors.get(raw) : raw,
              ).catch(() => undefined)
            : undefined,
        )
      : await page(raw)
  }
  const below = stripBase(url.pathname, baseURL)
  const internal = below === undefined || below.startsWith("/_hamur/") || url.pathname.includes("/_hamur/")
  const fallback = async (failure: unknown) => {
    await report(context, failure, event, "error-page", { handled: false })
    const masked = maskedOf(normalizeError(context, error))
    return new Response(masked.message, {
      status: masked.status,
      headers: { "content-type": "text/plain; charset=utf-8" },
    })
  }
  const last = (raw: unknown) => own(raw).catch(fallback)
  const notes = notesOf(event)
  if (errorLinks.length === 0 || internal || notes.inErrorHandlers)
    return withHeaders(await last(error), corsHeaders(event.response.headers))
  notes.inErrorHandlers = true
  try {
    const response = await runErrorChain(error, event, {
      links: errorLinks,
      last,
      mask: (raw) => maskedOf(normalizeError(context, raw)),
      fault: (thrown) => report(context, thrown, event, "hook", { handled: false }),
    }).catch(fallback)
    return withHeaders(response, corsHeaders(event.response.headers))
  } finally {
    notes.inErrorHandlers = false
  }
}

const maskedOf = (error: HamurError) => ({ status: error.status, message: error.message })

/** A handler's own answer keeps what Hamur marked on the page answer it replaces. */
function carryAnswerMarks(page: Response, answer: Response): Response {
  if (isStreamBody(page) && answer.body) markStreamBody(answer)
  if (hasNonce(page)) markNonce(answer)
  if (isMiddlewareRedirect(page)) markMiddlewareRedirect(answer)
  return answer
}

/** A page answer, through the render handlers when a door sets one. */
export function rendered(context: ErrorsContext, event: HamurEvent, page: () => Promise<Response>): Promise<Response> {
  const { renderLinks } = context
  if (!renderLinks.length) return page()
  return runRenderChain(event, {
    links: renderLinks,
    last: page,
    fault: (thrown) => report(context, thrown, event, "hook", { handled: false }),
    hidden: (raw) => report(context, raw, event, eventStage(event).phase ?? "render", { handled: false }),
    steers: (thrown) => thrown === FALL_THROUGH || isRewrite(thrown),
    carry: carryAnswerMarks,
  })
}

/** The storage sessions' write lands before the answer leaves and their cookies join it then; a failed write answers as an error without them. */
export function withSessionsWritten(
  context: ErrorsContext,
  response: Response,
  request: RequestInput,
  event: HamurEvent,
): Response | Promise<Response> {
  if (!hasSignedCookies(event) && !hasSessionWrites(event)) return response
  return written(context, response, request, event)
}

async function written(
  context: ErrorsContext,
  response: Response,
  request: RequestInput,
  event: HamurEvent,
): Promise<Response> {
  try {
    return withSessionHeaders(response, [...(await flushSignedCookies(event)), ...(await flushSessions(event))])
  } catch (error) {
    await response.body?.cancel().catch(() => {})
    return failed(context, error, request, event, new URL(request.url), true)
  }
}

/** A client that left: an incomplete body or an abort reason. */
export function leftOut(context: ErrorsContext, raw: unknown, event: HamurEvent): boolean {
  const { abortReasons } = context
  if (isIncompleteBody(raw)) return true
  if (typeof raw === "object" && raw !== null && abortReasons.has(raw)) return true
  const { signal } = inputOf(event)
  return signal.aborted && raw === signal.reason
}

/** One log record for the error, then the `error` hooks; the hooks are awaited for an answered error and run through `waitUntil` for one no answer carries. */
export async function report(
  errors: ErrorsContext,
  raw: unknown,
  event: HamurEvent,
  phase: ErrorPhase,
  { handled = true, masked: answered, tags }: Parameters<ErrorReporter>[3] = {},
): Promise<void> {
  const { hooks, log, shownErrors, maskLogged, routeOf } = errors
  if (leftOut(errors, raw, event) || shownErrors.has(raw as object)) return
  const error = normalizeError(errors, raw)
  const masked = answered ?? { status: error.status, message: error.message }
  const route = routeOf(inputOf(event))
  const span = eventTrace(event)?.span
  const context: ErrorContext = {
    phase,
    ...(route ? { route } : {}),
    ...(span ? { traceId: span.traceId, spanId: span.spanId } : {}),
    get requestId() {
      return getRequestId(event)
    },
    masked,
    handled,
    ...(tags ? { tags } : {}),
  }
  const fields = { phase, ...(route ? { route } : {}), status: masked.status, ...(tags ? { tags } : {}) }
  const alreadyLogged =
    typeof raw === "object" &&
    raw !== null &&
    (maskLogged.has(raw) ||
      (isHamurError(raw) && typeof raw.cause === "object" && raw.cause !== null && maskLogged.has(raw.cause)))
  const level = handled && masked.status < 500 && (isHamurError(raw) || isLocalAnswer(raw)) ? "debug" : "error"
  // event.log reads the request id, so a record that the level filters out must not touch it
  const logger = (log.logger.enabled(level) ? event.log : log.logger).child({ name: "hamur" })
  if (!alreadyLogged) logger[level](raw, undefined, fields)
  if (level === "error") addError(event.request, raw)
  const run = async () => {
    try {
      await hooks.callHook("error", raw, event, context)
    } catch (hookError) {
      logger.error(hookError, undefined, { phase: "hook", status: 500 })
    }
  }
  if (handled) await run()
  else event.waitUntil(run())
}

export const callErrorHook = (context: ErrorsContext, error: unknown, event: HamurEvent) =>
  report(context, error, event, eventStage(event).phase ?? "request")

/** A same-origin 4xx of an in-process call, which keeps its message and data. */
function isLocalAnswer(raw: unknown): raw is FetchError {
  return raw instanceof FetchError && isLocalFetchError(raw) && raw.status >= 400 && raw.status <= 499
}

/** The masked error an answer takes its status from. */
export function normalizeError(context: ErrorsContext, raw: unknown): HamurError {
  return answerError(maskedValue(context, raw), raw)
}

/** The masked error a component reads, with the status of a foreign error. */
export function maskedValue(context: ErrorsContext, raw: unknown): HamurError {
  const { dev } = context
  if (isHamurError(raw)) return raw
  if (isLocalAnswer(raw)) return createError({ status: raw.status, ...answeredError(raw.status, raw.data), cause: raw })
  const message = dev ? (raw instanceof Error ? raw.message : String(raw)) : undefined
  const error = createError({ status: foreignStatus(raw) ?? 500, message, cause: raw })
  return isLocalFetchError(raw) ? error : markForeign(error)
}

/** What the app masks while it renders (`useAsyncData` failures, error boundaries) never reaches the `error` hook, so the original is logged here. */
export const maskRendered = (context: ErrorsContext, event: HamurEvent) => (raw: unknown) => {
  const { maskLogged } = context
  const error = maskedValue(context, raw)
  if (
    !isHamurError(raw) &&
    !isLocalAnswer(raw) &&
    !leftOut(context, raw, event) &&
    !(typeof raw === "object" && raw !== null && maskLogged.has(raw))
  ) {
    event.log.child({ name: "hamur" }).error(raw, undefined, { phase: "render", status: error.status })
    if (typeof raw === "object" && raw !== null) maskLogged.add(raw)
  }
  return error
}
