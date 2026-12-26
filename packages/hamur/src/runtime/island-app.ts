import type { ResolvedRoute } from "../adapter/types.ts"
import type { AppContext } from "../app/app.ts"
import { createAppBase, lazyPart, normalizeRuntimeApp, withRuntimeConfig } from "../app/app-context.ts"
import { keepDecisions } from "../app/authz-answers.ts"
import { documentErrorOf, documentErrorStore, setErrorStore } from "../app/error-store.ts"
import type { ClearErrorOptions } from "../app/error.ts"
import type { HeadDocument } from "../app/head.ts"
import { nameNavigateTo } from "../app/island-navigate.ts"
import { islandPageConfig } from "../app/island-page.ts"
import { setIslandTarget } from "../app/island-target.ts"
import { setFetchBaseURL, setRouteBase } from "../app/page-base.ts"
import { partOf } from "../app/parts.ts"
import { createPathHref } from "../app/path-href.ts"
import { commitOnceNavigation } from "../app/once.ts"
import { pluginsRan } from "../app/plugins-ran.ts"
import { createState } from "../app/state.ts"
import { logClient } from "../app/client-log.ts"
import type { PageScriptTag } from "../app/page-scripts.ts"
import { isAppLink, linkPlugins, noteLinksWith } from "../app/island-link.ts"
import { parse } from "../shared/parse.ts"
import { islandRoute, type IslandPayload, type SharedIslandContext, type SwapKind } from "./islands.ts"

/**
 * The app context and the frozen route every island of the page reads, from the payload's text; the route is the one the server
 * rendered the islands with, so `hash` is `""`. `$fetch` and the route paths take `baseURL` from here. `sent` is the call count a
 * swap's request was sent with, when the text came from one.
 */
export function islandContext(
  text: string | null | undefined,
  {
    baseURL = "/",
    buildAssetsDir,
    trailingSlash,
    document,
    sent,
  }: {
    baseURL?: string
    buildAssetsDir?: string | undefined
    trailingSlash?: string | undefined
    document?: HeadDocument
    sent?: number | undefined
  },
): SharedIslandContext {
  setFetchBaseURL(baseURL)
  setRouteBase(baseURL)
  const payload = (text ? parse(text) : {}) as IslandPayload
  const { authz, ...modulePayload } = payload.modules ?? {}
  if (authz) keepDecisions(authz, sent)
  const { routeAnnouncer } = islandPageConfig
  const app = createAppBase({
    state: createState(payload.state),
    config: {
      ...(payload.config ?? { public: {} }),
      runtimeApp: normalizeRuntimeApp({ baseURL, ...(buildAssetsDir ? { buildAssetsDir } : {}) }),
      ...(routeAnnouncer !== undefined ? { routeAnnouncer } : {}),
    },
    modulePayload,
  })
  lazyPart(app, "asyncData", () => withRuntimeConfig(partOf("asyncData")(), app))
  lazyPart(app, "head", () => {
    const { create, scripts } = partOf("head")
    const head = create({ ...(document ? { document } : {}), baseURL })
    if (document) startPageScriptsOf((applied) => scripts(head, applied))
    return head
  })
  if (payload.error) {
    app.error = documentErrorStore(payload.error, leaveError)
    // Without `show`: `showError` still throws here, as there is no error page to show in place.
    setErrorStore({ clear: leaveError })
  }
  if (linkPlugins.length) {
    linkWatch.set(app, (to) => warnUnresolvedLink(app, to))
    noteLinksWith(noteUnresolvedLink)
  }
  const base = `${baseURL.replace(/\/+$/, "")}/`
  const href = createPathHref(base, trailingSlash)
  nameNavigateTo()
  setIslandTarget(href)
  return { app, route: islandRoute(payload), baseURL: base, href }
}

/** `clearError` of an island error page, which has no navigator: `redirect`, or this URL again, loads as a document. */
async function leaveError({ redirect }: ClearErrorOptions = {}): Promise<void> {
  if (redirect) await (await import("../app/redirect.ts")).navigateTo(redirect, { document: true })
  // `replace` of a URL with a fragment only scrolls.
  else if (location.href.includes("#")) location.reload()
  else location.replace(location.href)
}

/** Starts the page scripts the islands name; a swap starts those of the islands it kept again. */
function startPageScriptsOf(take: (applied: () => void) => () => PageScriptTag[]): void {
  let following = false
  const listed = take(() => {
    void Promise.all([import("../app/page-scripts.ts"), import("../app/page-script-host.ts")])
      .then(([{ pageScriptsOf }, { pageScriptHost }]) => {
        const scripts = pageScriptsOf(globalThis.document, pageScriptHost)
        if (!following) scripts.follow(listed)
        following = true
        // Read now: the islands that named them may have left the page while the module loaded.
        return scripts.name(listed())
      })
      .catch((error: unknown) => logClient("error", error))
  })
}

const linkWatch = new WeakMap<object, (to: unknown) => void>()
const linkWarned = new WeakSet<AppContext>()

function noteUnresolvedLink(app: object | null | undefined, to: unknown, external: boolean | undefined): void {
  if (app && isAppLink(to, external)) linkWatch.get(app)?.(to)
}

/** Once per page: a `Link` an island renders in the browser that a link plugin left off the page would have resolved. */
function warnUnresolvedLink(app: AppContext, to: unknown): void {
  if (linkWarned.has(app)) return
  const ran = new Set(pluginsRan(app).map(({ file }) => file))
  const missing = linkPlugins.filter((file) => !ran.has(file))
  if (!missing.length) return
  linkWarned.add(app)
  for (const file of missing)
    logClient(
      "warn",
      `Link to ${JSON.stringify(to)} in an island is not resolved by plugin ${file}, which does not run on this island page: no island rendered a Link on the server`,
    )
}

/**
 * The context of the islands a swap brings in: the page's one app, so they share its state store with the islands a swap
 * kept, the route of the new payload, the new payload's state only for keys the store does not hold, which the kept islands own,
 * and the new payload's module data in place of the old.
 */
export function swappedIslandContext(
  shared: SharedIslandContext,
  payload: IslandPayload,
  sent?: number,
): SharedIslandContext {
  const { authz, ...modulePayload } = payload.modules ?? {}
  if (authz) keepDecisions(authz, sent)
  for (const [key, value] of Object.entries(payload.state ?? {}))
    if (!shared.app.state.has(key)) shared.app.state.set(key, value)
  // A swap only brings in a page that answered 2xx, never an error page.
  if (documentErrorOf(shared.app.error)) {
    delete shared.app.error
    setErrorStore(undefined)
  }
  const held = shared.app.modulePayload
  for (const key of Object.keys(held)) delete held[key]
  Object.assign(held, modulePayload)
  linkWarned.delete(shared.app)
  return { ...shared, route: islandRoute(payload) }
}

/** `runIslandPlugins` of `island-plugins.ts`, which a page that lists no plugin does not load. */
export const runIslandPlugins: typeof import("./island-plugins.ts").runIslandPlugins = (...args) =>
  import("./island-plugins.ts").then((module) => module.runIslandPlugins(...args))

/** `app:mounted` once the plugins ran, and a swap's `page:start` and `page:finish`; a hook that throws is a client error, never the islands'. */
export function callIslandHook(
  app: AppContext,
  name: "app:mounted" | "page:start" | "page:finish",
  route: ResolvedRoute,
  action?: SwapKind,
): Promise<void> {
  if (name === "page:start") commitOnceNavigation(app)
  const called =
    name === "app:mounted"
      ? app.hooks.callHook(name, app)
      : app.hooks.callHook(name, route, { ...(action && { action }) })
  return called.catch(async (error: unknown) =>
    (await import("../app/client-error.ts")).reportClientError(app, error, { render: false }),
  )
}
