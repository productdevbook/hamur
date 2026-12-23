import type { Component } from "svelte"
import type { ClientContext, RenderContext, RenderTree, RouteValue, RouterApi, RouterSource } from "hamur/adapter"
import { createRouterApi, activation, detach, setHidden } from "hamur/adapter"
import type { Source } from "./store.ts"
import { createSource } from "./store.ts"
import type { KeepAliveBase } from "./keepalive.ts"
import type { AppState } from "./contexts.ts"
import { APP_KEY, ACTIVATION_KEY, routeValue, rootState } from "./contexts.ts"

export * from "./contexts.ts"
export { islandSource } from "./island-source.ts"

export function routerOf(
  navigator: unknown,
  baseURL = "/",
  page?: Omit<RouterSource, "navigator" | "baseURL">,
): RouterApi {
  return createRouterApi({ ...page, navigator, baseURL })
}

export function appState(
  ctx: Pick<RenderContext | ClientContext, "route" | "tree" | "payload" | "app" | "head" | "href"> & {
    navigator?: unknown
    baseURL?: string
  },
): AppState {
  return { ...rootState(ctx, routerOf(ctx.navigator, ctx.baseURL, ctx)), head: ctx.head }
}

let keptComponent: Component<any> | undefined

/** The core's keep-alive feature loads the outlet (`Adapter.keepAliveOutlet`) and hands it to `installKeepAlive` before the first tree that holds kept units; it takes what it needs from the object it is built with, so its chunk imports nothing from the base. */
export function installKeepAlive(module: { default: Component<any> }): void {
  keptComponent ??= module.default
}

export function keptOutlet(): Component<any> {
  if (!keptComponent)
    throw new Error(
      "A tree with kept pages was rendered before the keep-alive part of the Svelte adapter was installed",
    )
  return keptComponent
}

export const keepAliveBase: KeepAliveBase = { APP_KEY, ACTIVATION_KEY, routeValue, activation, detach, setHidden }

/** An intercepting chain reads the intercepted route with the history entry of the page kept. */
export function interceptedRoute(page: AppState, slot: RenderTree): RouteValue {
  const { state, key, navigationType } = page.route
  return routeValue({ ...page.context, route: { ...slot.route!, state, key, navigationType }, tree: slot })
}

export function appSource(ctx: Parameters<typeof appState>[0]): Source<AppState> {
  return createSource(appState(ctx))
}
