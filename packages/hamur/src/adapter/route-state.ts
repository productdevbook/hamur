import type { ErrorPageProps, HamurError } from "../app/error.ts"
import type { RenderMode, RouteState } from "./api.ts"
import type { ResolvedRoute } from "./types.ts"

const base = new WeakMap<object, RenderMode>()

const failedURL = (payload: Record<string, unknown> | undefined): string => {
  const served = (payload?.error ?? (payload?.boundary as { error?: unknown } | undefined)?.error) as
    { url?: unknown } | undefined
  return typeof served?.url === "string" ? served.url : ""
}

interface StateSource {
  route?: Pick<ResolvedRoute, "state" | "key" | "navigationType" | "mask">
  app?: { error?: { get(): ErrorPageProps | undefined } }
  payload?: Record<string, unknown>
  tree?: { error?: HamurError }
}

/**
 * `status`, `error` and `renderMode` of `useRoute()` for one render, with the history entry's `state`, `key` and
 * `navigationType` of `route` and its `mask`. `status` is the error page's status while one
 * is shown, else the `status` the payload carries (a loader's `data(…, { status })`), else 200; a status a component
 * sets is not reflected. `renderMode` is `"prerendered"` for a payload marked by the prerender; otherwise it is `"spa"` for
 * the shell of a page load that was not server rendered and `"ssr"` for one that was, which a later client navigation of the
 * same page load keeps.
 */
export function routeStateOf({ route, app, payload, tree }: StateSource): RouteState {
  const error = tree?.error
  const status = error
    ? typeof error.status === "number"
      ? error.status
      : 500
    : typeof payload?.status === "number"
      ? payload.status
      : 200
  let mode = app ? base.get(app) : undefined
  if (mode === undefined) {
    mode = payload?.serverRendered === false ? "spa" : "ssr"
    if (app) base.set(app, mode)
  }
  const props: ErrorPageProps | undefined =
    error &&
    (app?.error?.get() ??
      (typeof error.toJSON === "function"
        ? { ...error.toJSON(), url: failedURL(payload) }
        : { status, message: error.message, url: failedURL(payload) }))
  return {
    status,
    error: props,
    renderMode: payload?.prerendered === true ? "prerendered" : mode,
    state: route?.state ?? {},
    key: route?.key ?? "",
    navigationType: route?.navigationType ?? "initial",
    mask: route?.mask,
  }
}
