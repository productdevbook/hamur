import { $, type QRL } from "@qwik.dev/core"
import { isServer } from "@qwik.dev/core/build"
import { createRouterApi } from "hamur/adapter"
import type { RouterApi } from "hamur/adapter"
import { clientContext } from "./client-context.ts"

/** `refresh()`, `refresh(key)`, `refresh(fn, input?)` and `refresh(fns)` in one signature: a `QRL` keeps the last overload only. */
type RefreshCall = (
  target?: string | readonly string[] | ((...args: any[]) => unknown) | ReadonlyArray<(...args: any[]) => unknown>,
  input?: unknown,
) => Promise<void>

/** What `useRouter()` gives: the six methods as QRLs, so a `$` that captures the router serializes, and `revalidation` as a store field. */
export interface QwikRouter {
  navigate: QRL<RouterApi["navigate"]>
  replace: QRL<RouterApi["replace"]>
  back: QRL<RouterApi["back"]>
  forward: QRL<RouterApi["forward"]>
  prefetch: QRL<RouterApi["prefetch"]>
  refresh: QRL<RefreshCall>
  /** `"loading"` while `refresh()` runs. */
  readonly revalidation: "idle" | "loading"
}

const routers = new WeakMap<object, RouterApi>()

/** The core's router over the page's navigator, one per app: it chains the search updaters of its calls. A resumed page starts its client first. On the server, the router a render without a navigator has. */
async function routerApi(): Promise<RouterApi> {
  if (isServer) return createRouterApi({})
  const ctx = await clientContext()
  let router = routers.get(ctx.navigator)
  if (!router) {
    router = createRouterApi({ navigator: ctx.navigator, baseURL: ctx.baseURL, href: ctx.href })
    routers.set(ctx.navigator, router)
  }
  return router
}

const navigate = $(((to, options) =>
  routerApi().then((router) => router.navigate(to, options))) as RouterApi["navigate"])
const replace = $(((to, options) => routerApi().then((router) => router.replace(to, options))) as RouterApi["replace"])
const back = $(() => routerApi().then((router) => router.back()))
const forward = $(() => routerApi().then((router) => router.forward()))
const prefetch = $(((to, options) =>
  routerApi().then((router) => router.prefetch(to, options))) as RouterApi["prefetch"])
const refresh = $(((...args: unknown[]) =>
  routerApi().then((router) => (router.refresh as (...given: unknown[]) => Promise<void>)(...args))) as RefreshCall)

/** The store behind `useRouter()`; the app's root writes `revalidation` on each change of the navigator's state. */
export type RouterStore = Omit<QwikRouter, "revalidation"> & { revalidation: "idle" | "loading" }

export const routerValue = (revalidation: "idle" | "loading" = "idle"): RouterStore => ({
  navigate,
  replace,
  back: back as QRL<RouterApi["back"]>,
  forward: forward as QRL<RouterApi["forward"]>,
  prefetch,
  refresh,
  revalidation,
})
