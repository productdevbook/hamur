import { createApp, createSSRApp } from "vue"
import type { App } from "vue"
import { setAdapterInstance } from "hamur/adapter"
import type { IslandContext } from "hamur/adapter"
import { createIslandRoot } from "../island-root.ts"
import { islandErrorHandler } from "./island-errors.ts"

const apps = new WeakMap<Element, App>()
const roots = new WeakMap<Element, ReturnType<typeof createIslandRoot>>()

async function start(
  create: typeof createSSRApp,
  el: Element,
  component: unknown,
  props: Record<string, unknown>,
  ctx: IslandContext,
): Promise<void> {
  const root = createIslandRoot(component, props, ctx)
  const app = create(root.component)
  app.config.idPrefix = ctx.idPrefix
  app.config.errorHandler = islandErrorHandler(ctx.app, el)
  root.install(app)
  apps.set(el, app)
  roots.set(el, root)
  await setAdapterInstance(ctx.app, app)
  // An unmountIsland during the await found the app not mounted yet; mounting now would leave it live on a removed element.
  if (apps.get(el) === app) app.mount(el)
}

/** Hydrates the island's server HTML in `el` as an app of its own. */
export function hydrateIsland(
  el: Element,
  component: unknown,
  props: Record<string, unknown>,
  ctx: IslandContext,
): Promise<void> {
  return start(createSSRApp, el, component, props, ctx)
}

/** Mounts the island into `el` in place of the fallback it holds. */
export function mountIsland(
  el: Element,
  component: unknown,
  props: Record<string, unknown>,
  ctx: IslandContext,
): Promise<void> {
  el.replaceChildren()
  return start(createApp, el, component, props, ctx)
}

export function unmountIsland(el: Element): void {
  apps.get(el)?.unmount()
  apps.delete(el)
  roots.delete(el)
}

/** Gives the island's app new props, which keeps its state. */
export function updateIsland(el: Element, props: Record<string, unknown>): Promise<void> | void {
  return roots.get(el)?.setProps(props)
}
