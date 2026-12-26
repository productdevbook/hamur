import type { RenderTree } from "../../adapter/types.ts"
import type { AppHooks } from "../../app/hooks.ts"
import type { ResolvedCsp } from "../../config/types.ts"
import type { ServerHooks } from "../../server/plugin.ts"
import type { ErrorPhase, ErrorReporter } from "../../server/error-context.ts"
import type { HamurEvent } from "../../server/event.ts"
import type { Hooks } from "../../hooks/index.ts"
import { createError, type ErrorPageProps, type HamurError } from "../../app/error.ts"
import { errorTree, matchedRouteName, type RouteTable, type StandaloneMeta } from "../../app/routes.ts"
import { wireStatusText } from "../../server/handler.ts"
import { isPrerender } from "../../shared/prerender.ts"
import { stripBase } from "../../shared/url.ts"
import { cspPolicy } from "../csp.ts"
import { errorDocument } from "../error-page.ts"
import { notesOf } from "./notes.ts"

/**
 * What the error page answer reads: the route table, the error page and its loader, the CSP of the built-in page and
 * the error reporting; it sets the payload and error of a `renderPage` request and keeps the loaded error page in
 * `loadedErrorPage`.
 */
export interface ErrorPageContext {
  table: RouteTable
  baseURL: string
  dev: boolean
  hooks: Hooks<ServerHooks & AppHooks>
  errorPage: unknown
  errorPageMeta: StandaloneMeta | undefined
  loadErrorPage: (() => Promise<ErrorPageModule>) | undefined
  loadedErrorPage?: Promise<ErrorPageModule>
  csp: ResolvedCsp | undefined
  cspHeader: string | undefined
  reportingHeader: Array<[string, string]>
  /** The 404s the handler makes for a path no page matches, which give `renderPage` no `error`. */
  unmatched: WeakSet<object>
  report: (raw: unknown, event: HamurEvent, phase: ErrorPhase, options?: Parameters<ErrorReporter>[3]) => Promise<void>
  normalizeError: (raw: unknown) => HamurError
  standaloneResponse: (
    url: URL,
    event: HamurEvent,
    page: {
      tree: RenderTree
      error: HamurError
      props: ErrorPageProps
      status: number
      statusText: string
      bare?: boolean
      islands?: true
    },
  ) => Promise<Response>
}

interface ErrorPageModule {
  default?: unknown
  meta?: StandaloneMeta
}

/** Adapters read `tree.error` itself, so in production it must not carry the throw's stack. */
function withoutStack(error: HamurError): HamurError {
  const copy = createError({
    status: error.status,
    statusText: error.statusText,
    message: error.message,
    data: error.data,
    fatal: error.fatal,
  })
  delete copy.stack
  return copy
}

const errorPageOf = (context: ErrorPageContext): Promise<ErrorPageModule> => {
  const { errorPage, errorPageMeta, loadErrorPage } = context
  if (!loadErrorPage) return Promise.resolve({ default: errorPage, meta: errorPageMeta })
  if (!context.loadedErrorPage) {
    const loading = loadErrorPage()
    context.loadedErrorPage = loading
    loading.catch(() => {
      if (context.loadedErrorPage === loading) delete context.loadedErrorPage
    })
  }
  return context.loadedErrorPage
}

export async function errorResponse(
  context: ErrorPageContext,
  url: URL,
  raw: unknown,
  event: HamurEvent,
  routed: boolean,
): Promise<Response> {
  const {
    table,
    baseURL,
    dev,
    hooks,
    errorPage,
    loadErrorPage,
    unmatched,
    report,
    normalizeError,
    standaloneResponse,
  } = context
  const asked = notesOf(event).pageAsk
  if (asked) {
    asked.payload = undefined
    if (typeof raw !== "object" || raw === null || !unmatched.has(raw)) asked.error = { value: raw }
  }
  const error = normalizeError(raw)
  const stack = dev ? (raw instanceof Error ? raw.stack : error.stack) : undefined
  const matched = routed ? matchedRouteName(table, url.pathname) : undefined
  const props: ErrorPageProps = {
    ...error.toJSON(),
    url: stripBase(url.pathname, baseURL) ?? url.pathname,
    ...(matched === undefined ? {} : { route: matched }),
    ...(stack ? { stack } : {}),
  }
  await hooks.callHook("page:error", error).catch((hookError) => report(hookError, event, "hook", { handled: false }))
  if (errorPage !== undefined || loadErrorPage) {
    try {
      const { default: page, meta } = await errorPageOf(context)
      if (page !== undefined)
        return await standaloneResponse(url, event, {
          tree: errorTree(page, dev ? error : withoutStack(error), props, async () => {}),
          error,
          props,
          status: error.status,
          statusText: wireStatusText(error),
          ...(meta?.scripts === false ? { bare: true } : {}),
          ...(meta?.hydrate === "islands" ? { islands: true as const } : {}),
        })
    } catch (renderError) {
      await report(renderError, event, "error-page", { masked: { status: error.status, message: error.message } })
    }
  }
  return defaultErrorPage(context, event, props, error.status, wireStatusText(error), stack)
}

export function defaultErrorPage(
  context: ErrorPageContext,
  event: HamurEvent,
  props: ErrorPageProps,
  status: number,
  statusText: string,
  stack?: string,
): Response {
  const { csp, cspHeader, reportingHeader } = context
  const headers = new Headers(event.response.headers)
  headers.set("content-type", "text/html; charset=utf-8")
  if (cspHeader && !isPrerender(event.request) && !headers.has("content-security-policy") && !headers.has(cspHeader))
    for (const [name, value] of [[cspHeader, cspPolicy(csp!, {})] as [string, string], ...reportingHeader])
      headers.set(name, value)
  return new Response(errorDocument(props, stack), {
    status,
    statusText,
    headers,
  })
}
