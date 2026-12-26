import type { LazyRoute, TableMatch } from "../../app/routes.ts"
import type { RouteRule } from "../../config/types.ts"
import type { ErrorPhase } from "../../server/error-context.ts"
import type { ServerMetrics } from "../../server/telemetry/metrics.ts"
import type { FormPost } from "./render.ts"
import { isActionFailure } from "../../app/action.ts"
import { createError } from "../../app/error.ts"
import { FORM_KEY } from "../../app/form.ts"
import { assertSameOrigin, isRedirect, resolveRedirect } from "../../app/redirect.ts"
import { exposedDecisions } from "../../server/authz/expose.ts"
import { armDeadline, isDeadlineError, withinDeadline } from "../../server/deadline.ts"
import { eventInternals, eventStage, type HamurEvent } from "../../server/event.ts"
import { clearMemo } from "../../server/memo.ts"
import { taintCheck } from "../../server/taint.ts"
import { getRequestURL } from "../../server/utils.ts"
import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2105 } from "../../shared/diagnostics/server/HAMUR_E2105.ts"
import { stringify } from "../../shared/serialize.ts"
import {
  FORM_TYPES,
  assertBodyType,
  functionInternals,
  isServerFunction,
  readFormInput,
  type ServerFunctionEntry,
} from "../function.ts"
import { responseHooks, type DocumentContext } from "./document.ts"
import {
  callFunction,
  directAnswer,
  functionFailure,
  measuredRun,
  type ServerFunctionContext,
} from "./server-function.ts"

/**
 * What a page's form post reads: the id table, the page match, the server function and document contexts and the
 * render of the page with the post's state; it adds a refused body type to `apiErrors`.
 */
export interface FormContext {
  dev: boolean
  routes: LazyRoute[]
  baseURL: string
  serverFunctions: Map<string, ServerFunctionEntry>
  readonly metrics: ServerMetrics | undefined
  serverFunctionContext: ServerFunctionContext
  documentContext: DocumentContext
  /** Errors a page path answers as an API does, JSON unless the request prefers HTML. */
  apiErrors: WeakSet<object>
  matchRoute: (url: URL) => TableMatch
  at: (event: HamurEvent, phase: ErrorPhase) => void
  redirectResponse: (redirect: { to: string; status: number }, headers: Headers) => Response
  shownURL: (event: HamurEvent, url: URL) => URL
  rendered: (event: HamurEvent, page: () => Promise<Response>) => Promise<Response>
  render: (event: HamurEvent, rule?: RouteRule, cached?: boolean, formPost?: FormPost) => Promise<Response>
}

/** A page path answers `GET` and `HEAD` by rendering, a `POST` with `_fn` by running that handler, anything else with 405. */
export async function post(
  context: FormContext,
  event: HamurEvent,
  rule: RouteRule,
  submit: typeof submitForm | undefined,
): Promise<Response> {
  const { matchRoute } = context
  const url = new URL(event.request.url)
  const called = event.request.method === "POST" ? url.searchParams.get(FORM_KEY) : null
  const match = matchRoute(url)
  if (called === null) {
    event.response.headers.set("allow", "GET, HEAD")
    throw createError({ status: 405 })
  }
  if (context.metrics) eventStage(event).route = match.chain.at(-1)!.path
  const colon = called.indexOf(":")
  const id = colon === -1 ? called : called.slice(0, colon)
  const entry = context.serverFunctions.get(id)
  if (!entry || !submit) throw createError({ status: 404 })
  return submit(context, event, rule, { url, called, colon, id, entry })
}

/** A form submission to a known function renders the page again unless the function gives a direct response. */
export async function submitForm(
  context: FormContext,
  event: HamurEvent,
  rule: RouteRule,
  {
    url,
    called,
    colon,
    id,
    entry,
  }: { url: URL; called: string; colon: number; id: string; entry: ServerFunctionEntry },
): Promise<Response> {
  const {
    dev,
    routes,
    baseURL,
    serverFunctionContext,
    documentContext,
    apiErrors,
    at,
    redirectResponse,
    shownURL,
    rendered,
    render,
  } = context
  if (entry.method !== "POST") {
    event.response.headers.set("allow", "GET, HEAD")
    throw createError({ status: 405 })
  }
  at(event, "function")
  const fn = await entry.load()
  if (!isServerFunction(fn)) throw new DiagnosticError(HAMUR_E2105, { name: entry.label })
  const { options } = functionInternals(fn)
  try {
    assertBodyType(event, FORM_TYPES)
  } catch (error) {
    apiErrors.add(error as object)
    throw error
  }
  if (options.timeout !== undefined) armDeadline(event, options.timeout)
  const body = await withinDeadline(event, readFormInput(event, eventInternals(event).maxBodySize, options.form))
  const failed = functionFailure(serverFunctionContext, event, id, entry.name)
  const keyed = { id, ...(colon === -1 ? {} : { instance: called.slice(colon + 1) }) }
  let formPost: FormPost
  try {
    const value = await withinDeadline(
      event,
      measuredRun(serverFunctionContext, event, entry.label, () =>
        callFunction(fn, options.batch === true, body.input, event, {}, body.values),
      ),
    )
    if (isRedirect(value))
      return redirectResponse(
        {
          to: assertSameOrigin(
            resolveRedirect(value, routes, baseURL, shownURL(event, url)),
            getRequestURL(event).origin,
          ).to,
          status: 303,
        },
        new Headers(event.response.headers),
      )
    const direct = directAnswer(
      serverFunctionContext,
      event,
      value,
      event.response.status,
      event.response.headers,
      failed,
    )
    if (direct) return direct
    stringify(isActionFailure(value) ? value.data : value, "function", undefined, undefined, taintCheck(event, dev))
    formPost = isActionFailure(value)
      ? {
          called,
          state: { ...keyed, failure: { status: value.status, data: value.data } },
          status: value.status,
          values: (value.data as { values?: unknown } | null | undefined)?.values,
        }
      : { called, state: { ...keyed, value }, status: event.response.status, values: undefined }
  } catch (raw) {
    if (isDeadlineError(event, raw)) throw raw
    const error = await failed(raw, true)
    formPost = {
      called,
      state: { ...keyed, error },
      status: error.status,
      values: (error.data as { values?: unknown } | null | undefined)?.values,
    }
  }
  clearMemo(event)
  await exposedDecisions(event)
  return rendered(event, async () => responseHooks(documentContext, await render(event, rule, false, formPost), event))
}
