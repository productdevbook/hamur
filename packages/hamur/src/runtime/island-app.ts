import type { ResolvedRoute } from "../adapter/types.ts"
import { createAppContext, normalizeRuntimeApp, type AppContext } from "../app/app.ts"
import { mergeDecisions } from "../app/authz.ts"
import { callAppError, reportClientError } from "../app/client-error.ts"
import {
  documentErrorOf,
  documentErrorStore,
  setErrorStore,
  toHamurError,
  toPageError,
  type ClearErrorOptions,
} from "../app/error.ts"
import { setFetchBaseURL } from "../app/fetch.ts"
import { createHead, takePageScripts, type Head, type HeadDocument } from "../app/head.ts"
import { pageScriptHost } from "../app/page-script-host.ts"
import { dependsOnOf, pluginNameOf, pluginsRan, runAppPlugins, type AppPluginRecord } from "../app/plugin.ts"
import { createPathHref, locationHref, type RouteLocation } from "../app/location.ts"
import type { NavigateOptions } from "../app/navigator/index.ts"
import { setRouteBase } from "../app/route-paths.ts"
import { nameNavigateTo } from "../app/island-navigate.ts"
import { islandPageConfig, islandSwap } from "../app/island-page.ts"
import { inMiddleware, isRedirect, navigateTo, onPage, setIslandTarget, startTarget } from "../app/redirect.ts"
import { createState } from "../app/state.ts"
import { logClient } from "../app/client-log.ts"
import { isAppLink, linkPlugins, noteLinksWith } from "../app/island-link.ts"
import { parse } from "../shared/serialize.ts"
import { appTarget } from "../shared/url.ts"
import { islandRoute, type IslandPayload, type SharedIslandContext } from "./islands.ts"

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
  if (authz) mergeDecisions(authz, sent)
  const head = createHead({ ...(document ? { document } : {}), baseURL })
  const { routeAnnouncer } = islandPageConfig
  if (document) startPageScriptsOf(head)
  const app = createAppContext({
    state: createState(payload.state),
    config: {
      ...(payload.config ?? { public: {} }),
      runtimeApp: normalizeRuntimeApp({ baseURL, ...(buildAssetsDir ? { buildAssetsDir } : {}) }),
      ...(routeAnnouncer !== undefined ? { routeAnnouncer } : {}),
    },
    head,
    modulePayload,
  })
  if (payload.error) {
    app.error = documentErrorStore(payload.error, leaveError)
    // `showError` still throws here, as there is no error page to show in place.
    setErrorStore({
      ...app.error,
      show: (error) => {
        throw toHamurError(error)
      },
    })
  }
  if (linkPlugins.length) {
    linkWatch.set(app, (to) => warnUnresolvedLink(app, to))
    noteLinksWith(noteUnresolvedLink)
  }
  const base = `${baseURL.replace(/\/+$/, "")}/`
  const href = createPathHref(base, trailingSlash)
  nameNavigateTo()
  setIslandTarget({
    navigator: { navigate: navigateWith(false), replace: navigateWith(true) },
    href: (to) => href(typeof to === "string" ? to : locationHref([], to)),
    get origin() {
      return location.href
    },
  })
  return { app, route: islandRoute(payload), baseURL: base, href }
}

/** A navigation of an island page: a swap once the swap module runs and takes the URL, else a document load. */
const navigateWith =
  (replace: boolean) =>
  (to: string | RouteLocation, { external = false, document }: NavigateOptions = {}) => {
    const target = typeof to === "string" ? to : onPage(locationHref([], to), new URL(location.href))
    const url = new URL(appTarget(target, external), location.href)
    const swapped = document ? undefined : islandSwap?.(url, replace)
    if (swapped) return swapped
    if (replace) location.replace(url.href)
    else location.assign(url.href)
    return Promise.resolve(undefined)
  }

/** `clearError` of an island error page, which has no navigator: `redirect`, or this URL again, loads as a document. */
async function leaveError({ redirect }: ClearErrorOptions = {}): Promise<void> {
  if (redirect) await navigateTo(redirect, { document: true })
  // `replace` of a URL with a fragment only scrolls.
  else if (location.href.includes("#")) location.reload()
  else location.replace(location.href)
}

/** Starts the page scripts the islands name; a swap starts those of the islands it kept again. */
function startPageScriptsOf(head: Head): void {
  let following = false
  const listed = takePageScripts(head, () => {
    void import("../app/page-scripts.ts")
      .then(({ pageScriptsOf }) => {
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
  if (authz) mergeDecisions(authz, sent)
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

/**
 * Runs the island plugins `files` names on the islands' app, each once per app, with each plugin a loaded one names in
 * `dependsOn`; every other record is passed without `load`, as a plugin of the other side is. `app:created` is called with the
 * first plugins that run on the app only. A plugin that throws is `app:error` with source `plugin`, and the islands still hydrate;
 * one that redirects replaces the document.
 */
export async function runIslandPlugins(
  plugins: AppPluginRecord[],
  app: AppContext,
  files: readonly string[],
): Promise<void> {
  try {
    const before = pluginsRan(app)
    const done = new Set(before.flatMap(({ file }) => (file ? [file] : [])))
    const runnable = plugins.filter((record) => record.load && record.file && !done.has(record.file))
    const chosen = new Map<AppPluginRecord, unknown>()
    const named = new Map<AppPluginRecord, string>()
    const add = async (records: AppPluginRecord[]) => {
      const loaded = await Promise.all(records.map((record) => record.load!()))
      records.forEach((record, index) => {
        chosen.set(record, loaded[index]!.default)
        named.set(record, pluginNameOf(record, loaded[index]!.default))
      })
    }
    await add(runnable.filter((record) => files.includes(record.file!)))
    let scanned = false
    for (;;) {
      const have = new Set([...named.values(), ...before.map(({ name }) => name)])
      const wanted = new Set([...chosen.values()].flatMap(dependsOnOf).filter((name) => !have.has(name)))
      if (!wanted.size) break
      const left = runnable.filter((record) => !chosen.has(record))
      const byRecord = left.filter((record) => wanted.has(record.name))
      if (byRecord.length) await add(byRecord)
      else if (scanned || !left.length) break
      else {
        scanned = true
        const loaded = await Promise.all(left.map((record) => record.load!()))
        const found = left.filter((record, index) => wanted.has(pluginNameOf(record, loaded[index]!.default)))
        if (!found.length) break
        await add(found)
      }
    }
    if (!chosen.size) return
    const kept = plugins.map((record) =>
      chosen.has(record)
        ? record
        : { name: before.find(({ file }) => file !== undefined && file === record.file)?.name ?? record.name },
    )
    // A plugin's `navigateTo` throws its redirect, as in the client entry of a full page.
    await inMiddleware(() => runAppPlugins(kept, app, before.length === 0))
  } catch (raw) {
    let error = raw
    if (isRedirect(raw))
      try {
        const { href } = location
        return location.replace(startTarget(raw, [], app.config.runtimeApp?.baseURL ?? "/", new URL(href)))
      } catch (refused) {
        error = refused
      }
    callAppError(app, toPageError(error), "plugin")
  }
}

/** `app:mounted` once the plugins ran, and a swap's `page:start` and `page:finish`; a hook that throws is a client error, never the islands'. */
export function callIslandHook(
  app: AppContext,
  name: "app:mounted" | "page:start" | "page:finish",
  route: ResolvedRoute,
): Promise<void> {
  const called =
    name === "app:mounted" ? app.hooks.callHook(name, app) : app.hooks.callHook(name, route, { action: "push" })
  return called.catch((error: unknown) => reportClientError(app, error, { render: false }))
}
