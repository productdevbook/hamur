import type { AppContext } from "../app/app.ts"
import { emptyClientPaths } from "../app/client-paths.ts"
import { setPrerenderedData } from "../app/data.ts"
import { createError, type CreateErrorOptions } from "../app/error.ts"
import { memoryHistory } from "../app/history.ts"
import { anchorLike, decideIntercept } from "../app/intercept.ts"
import type { Navigator } from "../app/navigator/index.ts"
import * as loadersFeature from "../app/navigator/loaders.ts"
import * as loadsFeature from "../app/navigator/loads.ts"
import * as readsFeature from "../app/navigator/reads.ts"
import * as readsChunkFeature from "../app/navigator/reads-chunk.ts"
import type { AppPluginRecord } from "../app/plugin.ts"
import type { ReadContext } from "../app/read.ts"
import { redirect } from "../app/redirect.ts"
import type { LazyRoute } from "../app/routes.ts"
import { serverFunctionStub } from "../app/server-function-call.ts"
import { holdClicks, start as startClient, type ClientOptions } from "../runtime/client.ts"
import { appGlobal, payloadId } from "../shared/app-id.ts"
import { functionURL } from "../shared/function-url.ts"
import { parse, stringify } from "../shared/serialize.ts"

export { holdClicks }

interface MountEntry {
  default: unknown
  show(component: unknown, props: Record<string, unknown>): void
  setProps(props: Record<string, unknown>): void | Promise<void>
  unmount(): void | Promise<void>
}

export interface MountTarget {
  entry: MountEntry
  component?: unknown
  /** A route stub's table, in place of the one page of `component`. */
  routes?: LazyRoute[]
  config: { public: Record<string, unknown> }
}

export interface TestMount {
  ready: Promise<void>
  routes: string[]
  setProps(props: Record<string, unknown>): Promise<void>
  unmount(): Promise<void>
}

const MOUNT_ROUTE = "hamur-test:mount"
let target: MountTarget | undefined

// As createPage settles: two animation frames, then 50 ms for what a library schedules after a paint (Preact effects).
const frames = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 50))))

/** The mounted stub's own mark on each of its requests, which tells the server the stub. */
const buildIdOf = (mountId: string) => `hamur-test-mount-${mountId}`

/** Calls the function of a read of the page at `path` in the test process. */
async function callRead(path: string, name: string, input: unknown, context: ReadContext, buildId: string) {
  const { signal, runtimeConfig } = context
  const response = await fetch(`/_hamur/test/mount/read?_b=${buildId}`, {
    method: "POST",
    body: stringify({ path, name, input, runtimeConfig }, "input"),
    signal,
  })
  if (!response.ok) throw createError({ status: response.status, message: await response.text() })
  const answer = parse(await response.text()) as {
    value?: unknown
    error?: CreateErrorOptions
    redirect?: { to: never; options: { status: number; external: boolean; document?: true; replace?: true } }
  }
  if (answer.error) throw createError(answer.error)
  if (answer.redirect) throw redirect(answer.redirect.to, answer.redirect.options)
  return answer.value
}

/**
 * `routes` with what a page of the stub calls for a read its payload has no value for: a query the payload was not rendered
 * with, a read that failed. The payload files stand for a static site, whose handlers have no server to call; here there is one.
 */
const withCalls = (routes: readonly LazyRoute[], baseURL: string, buildId: string): LazyRoute[] =>
  routes.map((route) => {
    const calls = Object.entries(route.reads ?? {}).map(([name, { h }]) => {
      if (h === undefined)
        return [
          name,
          { fn: (input: unknown, context: ReadContext) => callRead(route.path, name, input, context, buildId) },
        ]
      const handler = serverFunctionStub(h, { method: "GET", url: functionURL(baseURL, h) })
      const fn = (...args: Parameters<typeof handler>) => {
        // The call looks at this before its first await.
        setPrerenderedData(false)
        try {
          return handler(...args)
        } finally {
          setPrerenderedData(true)
        }
      }
      return [name, { fn }]
    })
    return {
      ...route,
      component: async () => ({ ...(await route.component()), reads: Object.fromEntries(calls) }),
      children: withCalls(route.children, baseURL, buildId),
    }
  })

export function setMountTarget(next: MountTarget): void {
  target = next
}

export function start(options: ClientOptions): Promise<void> {
  const mounted = target
  if (!mounted) return Promise.reject(new Error("hamur/test: the mount entry gave no component"))
  const script = document.getElementById(appGlobal("_test_props"))
  const props = JSON.parse(script?.textContent || "{}") as Record<string, unknown>
  const payload = document.createElement("script")
  payload.type = "application/json"
  payload.id = payloadId()
  const mountId = script?.getAttribute("data-mount")
  payload.textContent = stringify({
    serverRendered: false,
    config: mounted.config,
    ...(mounted.routes && mountId ? { buildId: buildIdOf(mountId) } : {}),
  })
  document.body.append(payload)
  if (mounted.routes) setPrerenderedData(true)
  else mounted.entry.show(mounted.component, props)
  let app: AppContext | undefined
  const capture: AppPluginRecord = {
    name: "hamur-test-mount",
    load: async () => ({ default: (context: AppContext) => void (app = context) }),
  }
  const routes = (mounted.routes && withCalls(mounted.routes, options.baseURL ?? "/", buildIdOf(mountId ?? ""))) ?? [
    {
      name: MOUNT_ROUTE,
      path: script?.getAttribute("data-path") ?? "/",
      component: async () => ({ default: mounted.entry.default, meta: { layout: false, appRoot: false } }),
      children: [],
    },
  ]
  let navigator: Navigator | undefined
  const settle = async () => {
    await app?.asyncData.settled()
    await frames()
  }
  const history = memoryHistory(script?.getAttribute("data-route") ?? "/")
  const takeLinks = (event: MouseEvent) => {
    const anchor = (event.target as Element | null)?.closest?.("a[href]")
    if (!navigator || typeof HTMLAnchorElement === "undefined" || !(anchor instanceof HTMLAnchorElement)) return
    const decision = decideIntercept(event, anchorLike(anchor), {
      current: history.location,
      baseURL: options.baseURL ?? "/",
      paths: emptyClientPaths(),
    })
    if (!decision.intercept) return
    event.preventDefault()
    void (decision.replace ? navigator.replace(decision.to) : navigator.navigate(decision.to)).catch(() => {})
  }
  if (mounted.routes) document.addEventListener("click", takeLinks)
  const ready = startClient({
    ...options,
    ...(mounted.routes
      ? {
          paths: emptyClientPaths(),
          features: {
            ...options.features,
            loaders: loadersFeature,
            loads: loadsFeature,
            readsChunk: readsChunkFeature,
            reads: readsFeature,
          },
        }
      : {}),
    routes,
    notFound: undefined,
    discoverRoutes: undefined,
    onNavigator: (created: Navigator) => {
      navigator = created
      options.onNavigator?.(created)
    },
    history,
    plugins: [capture, ...(options.plugins ?? [])],
  }).then(settle)
  const mount: TestMount = {
    ready,
    routes: routes.map((route) => route.path),
    async setProps(next) {
      await mounted.entry.setProps(next)
      await settle()
    },
    async unmount() {
      document.removeEventListener("click", takeLinks)
      await mounted.entry.unmount()
      await frames()
    },
  }
  ;(globalThis as { __hamur_test_mount?: TestMount }).__hamur_test_mount = mount
  return ready
}
