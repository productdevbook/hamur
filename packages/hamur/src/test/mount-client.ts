import type { AppContext } from "../app/app.ts"
import { emptyClientPaths } from "../app/client-paths.ts"
import { setPrerenderedData } from "../app/data.ts"
import { memoryHistory } from "../app/history.ts"
import { anchorLike, decideIntercept } from "../app/intercept.ts"
import type { Navigator } from "../app/navigator/index.ts"
import * as loadersFeature from "../app/navigator/loaders.ts"
import * as loadsFeature from "../app/navigator/loads.ts"
import * as readsFeature from "../app/navigator/reads.ts"
import * as readsChunkFeature from "../app/navigator/reads-chunk.ts"
import type { AppPluginRecord } from "../app/plugin.ts"
import type { LazyRoute } from "../app/routes.ts"
import { holdClicks, start as startClient, type ClientOptions } from "../runtime/client.ts"
import { appGlobal, payloadId } from "../shared/app-id.ts"
import { stringify } from "../shared/serialize.ts"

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
    ...(mounted.routes && mountId ? { buildId: `hamur-test-mount-${mountId}` } : {}),
  })
  document.body.append(payload)
  if (mounted.routes) setPrerenderedData(true)
  else mounted.entry.show(mounted.component, props)
  let app: AppContext | undefined
  const capture: AppPluginRecord = {
    name: "hamur-test-mount",
    load: async () => ({ default: (context: AppContext) => void (app = context) }),
  }
  const routes = mounted.routes ?? [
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
