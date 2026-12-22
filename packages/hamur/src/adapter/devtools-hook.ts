import { devReads } from "../app/dev-reads.ts"
import type { DevtoolsCurrentRoute, DevtoolsPage, DevtoolsPayload, DevtoolsRead } from "../app/devtools.ts"
import { settledOf } from "../shared/deferred.ts"
import { stringify } from "../shared/serialize.ts"
import { appGlobal, payloadId } from "../shared/app-id.ts"
import { hydrationReports, onHydration, setHydrationRoute } from "./hydration.ts"
import { badge, onBadge, setBadgeRoute, setToolbarPresent } from "./indicator.ts"
import { marks, onMark } from "./timing.ts"
import type { AdapterClientEntry, ClientContext } from "./types.ts"

/** The `window` key of the page hook. */
export const DEVTOOLS_HOOK = appGlobal("_devtools")

const encoder = new TextEncoder()

function documentPayloadBytes(): number {
  return encoder.encode(document.getElementById(payloadId())?.textContent ?? "").length
}

/** Sets `window.__hamur_devtools` and returns `adapter` with `hydrate`, `mount` and `update` reporting each context to it. */
export function installDevtoolsHook<A extends AdapterClientEntry>(adapter: A): A {
  let shown: ClientContext | undefined
  const screen = (): ClientContext => {
    if (!shown) throw new Error("The page hook has no app yet: the page has not started")
    return shown
  }
  const watch =
    (paint: (ctx: ClientContext) => void | Promise<void>) =>
    (ctx: ClientContext): void | Promise<void> => {
      shown = ctx
      const painted = paint(ctx)
      const route = () => setBadgeRoute(ctx.navigator.currentRoute.name)
      if (painted instanceof Promise) return painted.then(route)
      route()
      return painted
    }

  const loaderData = (): Record<string, unknown> =>
    Object.fromEntries(
      Object.entries((shown?.payload.data ?? {}) as Record<string, unknown>).filter(([key]) => !key.startsWith("$")),
    )

  const reads = (): DevtoolsRead[] => {
    if (!shown) return []
    const asked = devReads()
    const values = (shown.payload.reads ?? {}) as Record<string, Record<string, unknown>>
    return Object.entries(values).flatMap(([level, own]) =>
      Object.entries(own).map(([name, value]): DevtoolsRead => {
        const lazy = value instanceof Promise
        const settled = lazy ? settledOf(value) : ({ status: "fulfilled", value } as const)
        return {
          level,
          name,
          ...(lazy ? { lazy } : {}),
          cache: !settled ? "pending" : settled.status === "rejected" ? "failed" : "start",
          ...asked.find((read) => read.level === level && read.name === name),
          ...(settled?.status === "fulfilled" ? { data: settled.value } : {}),
        }
      }),
    )
  }

  const page: DevtoolsPage = {
    version: 1,
    router: {
      current(): DevtoolsCurrentRoute {
        if (!shown) return { name: "", path: location.pathname, params: {}, matches: [] }
        const route = shown.navigator.currentRoute
        const data = loaderData()
        return {
          name: route.name,
          path: route.path,
          params: route.params,
          matches: route.matched.map((match) => ({ name: match.name, path: match.path, data: data[match.name] })),
        }
      },
      pending() {
        const state = shown?.navigator.peek()
        return state?.state === "loading" || state?.revalidation === "loading"
      },
      async navigate(path) {
        const ctx = screen()
        await ctx.navigator.navigate(ctx.href(path))
      },
    },
    payload(): DevtoolsPayload {
      if (!shown) return { data: {}, reads: [], state: {}, asyncData: [], bytes: documentPayloadBytes() }
      const { app, payload } = shown
      const state = app.state.dump()
      const asyncData = app.asyncData.keys().flatMap((key) => {
        const entry = app.asyncData.get(key)
        return entry
          ? [{ key, status: entry.status, ...(entry.error === undefined ? {} : { error: entry.error }) }]
          : []
      })
      let bytes: number
      try {
        bytes = encoder.encode(stringify({ ...payload, state })).length
      } catch {
        bytes = documentPayloadBytes()
      }
      return { data: loaderData(), reads: reads(), state, asyncData, bytes }
    },
    setState(key, value) {
      screen().app.state.set(key, value)
    },
    refresh(key) {
      return screen().navigator.refresh(key)
    },
    head() {
      return Array.from(document.head.children, (node) => {
        const attrs: Record<string, string> = {}
        for (const { name, value } of Array.from(node.attributes)) attrs[name] = value
        const text = node.textContent ?? ""
        return { tag: node.localName, attrs, ...(text === "" ? {} : { text }) }
      })
    },
    marks,
    hydration: hydrationReports,
    badge,
    on(event, fn) {
      if (event === "mark") return onMark(fn)
      if (event === "hydration") return onHydration(fn)
      if (event === "badge") return onBadge(fn as (text: string) => void)
      throw new TypeError(`The page hook has no event "${event as string}"`)
    },
  }
  let toolbar: DevtoolsPage["toolbar"]
  Object.defineProperty(page, "toolbar", {
    enumerable: true,
    get: () => toolbar,
    set(value: DevtoolsPage["toolbar"]) {
      toolbar = value
      setToolbarPresent(value !== undefined)
    },
  })
  setHydrationRoute(() => shown?.navigator.currentRoute.name)
  ;(globalThis as Record<string, unknown>)[DEVTOOLS_HOOK] = page
  return { ...adapter, hydrate: watch(adapter.hydrate), mount: watch(adapter.mount), update: watch(adapter.update) }
}
