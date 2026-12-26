import { publicError } from "../app/app.ts"
import { toPageError, type ErrorPageProps } from "../app/error.ts"
import { callAppError } from "../app/client-error.ts"
import { logClient } from "../app/client-log.ts"
import { setResponseStatus } from "../app/response.ts"
import { boundaryCatches, boundaryId, boundaryKind, type BoundaryKind } from "../app/routes.ts"
import type { ClientContext, RenderContext, RenderEntry } from "./types.ts"
import { stripBase } from "../shared/url.ts"

const caughtOnServer = new WeakMap<object, { error: unknown }>()
const lateOnServer = new WeakMap<object, unknown[]>()
const fallbackOnServer = new WeakMap<object, Map<string, Fallback>>()
const shellSent = new WeakSet<object>()
const reportedOnServer = new WeakMap<object, WeakSet<object>>()
const reportedOnClient = new WeakSet<object>()
const lastPrimitive = new WeakMap<object, unknown>()

/** The error a route boundary caught while the server rendered `app`'s shell, once; the handler runs `error` and `page:error` for it. From then on a catch is a late one. */
export function takeCaughtRenderError(app: object): { error: unknown } | undefined {
  const caught = caughtOnServer.get(app)
  caughtOnServer.delete(app)
  shellSent.add(app)
  return caught
}

/** The errors route boundaries caught after the shell was sent (react's late states, solid's replaced fragments); the status and `payload.boundary` stay as sent. */
export function takeLateRenderErrors(app: object): unknown[] {
  const afterShell = takeClientFallbacks(app).errors
  const late = [...afterShell, ...(lateOnServer.get(app) ?? [])]
  lateOnServer.delete(app)
  return late
}

interface Fallback {
  error: unknown
  onSsrError?: (error: unknown) => unknown
}

/**
 * A `ClientFallback` whose children threw during SSR, by its id. The id goes to `payload.clientFallback` for the client to
 * render the children fresh; `error` goes to `onSsrError` and to the server `error` hook; the answer stays as it is.
 */
export function clientFallback(
  app: object,
  id: string,
  error: unknown,
  onSsrError?: (error: unknown) => unknown,
): void {
  const held = fallbackOnServer.get(app)
  if (held) held.set(id, { error, onSsrError })
  else fallbackOnServer.set(app, new Map([[id, { error, onSsrError }]]))
}

/** The `ClientFallback` ids recorded for `app` and the errors for the `error` hook, `onSsrError` having seen each; the handler calls it once the shell is rendered, and again for what is recorded after it. */
export function takeClientFallbacks(app: object): { ids: string[]; errors: unknown[] } {
  const held = fallbackOnServer.get(app)
  fallbackOnServer.delete(app)
  const errors: unknown[] = []
  const fail = (thrown: unknown) => {
    const list = lateOnServer.get(app)
    if (list) list.push(thrown)
    else lateOnServer.set(app, [thrown])
  }
  for (const { error, onSsrError } of held?.values() ?? []) {
    errors.push(error)
    if (!onSsrError) continue
    try {
      Promise.resolve(onSsrError(error)).catch(fail)
    } catch (thrown) {
      errors.push(thrown)
    }
  }
  return { ids: [...(held?.keys() ?? [])], errors }
}

function reportCaught(
  ctx: RenderContext | ClientContext,
  error: unknown,
  masked: ReturnType<typeof toPageError>,
): void {
  if (ctx.app.event) {
    if (typeof error === "object" && error !== null) {
      let reported = reportedOnServer.get(ctx.app)
      if (!reported) reportedOnServer.set(ctx.app, (reported = new WeakSet()))
      if (reported.has(error)) return
      reported.add(error)
    }
    if (!shellSent.has(ctx.app)) return void caughtOnServer.set(ctx.app, { error })
    const late = lateOnServer.get(ctx.app)
    if (late) late.push(error)
    else lateOnServer.set(ctx.app, [error])
    return
  }
  if (typeof error === "object" && error !== null) {
    if (reportedOnClient.has(error)) return
    reportedOnClient.add(error)
  } else {
    if (lastPrimitive.has(ctx.app) && lastPrimitive.get(ctx.app) === error) return
    lastPrimitive.set(ctx.app, error)
  }
  callAppError(ctx.app, masked, "render")
  void ctx.app.hooks?.callHook("page:error", masked).catch((hookError) => logClient("error", hookError))
}

/**
 * What the page level `entry` renders after its own render or a level below threw: its not-found component for a
 * 404, else its route boundary, with the `id` and `caught` of the entry in that place; `undefined` when none covers it or the error
 * is a redirect or `fatal`, and the adapter rethrows. A `component` that is a promise is one whose chunk is loading: the adapter renders
 * nothing there and calls this again once it settled. On the server it sets the answer's status and `payload.boundary` while
 * the body is still a string, `render: true` marking it caught by a render.
 */
export function routeBoundary(
  ctx: RenderContext | ClientContext,
  entry: RenderEntry,
  error: unknown,
): { component: unknown; error: ErrorPageProps; id: string; caught: BoundaryKind } | undefined {
  if (!entry.boundary || !boundaryCatches(error)) return undefined
  const masked = toPageError(publicError(ctx.app, error))
  const kind = boundaryKind(entry.boundary, masked)
  if (kind === undefined) return undefined
  const component = kind === "not-found" ? entry.boundary.notFound : entry.boundary.error
  const props: ErrorPageProps = {
    ...masked.toJSON(),
    url: stripBase(ctx.url.pathname, ctx.baseURL) ?? ctx.url.pathname,
    route: ctx.route.name,
  }
  const id = boundaryId({ name: entry.id }, kind)
  reportCaught(ctx, error, masked)
  if (ctx.app.event && !shellSent.has(ctx.app)) {
    setResponseStatus(ctx.app, masked.status, masked.statusText)
    ctx.payload.status = props.status
    ctx.payload.boundary = { id, error: props, render: true }
  }
  return { component, error: props, id, caught: kind }
}
