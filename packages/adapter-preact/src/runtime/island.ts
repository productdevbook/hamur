import { h, hydrate, render } from "preact"
import type { IslandContext } from "hamur/adapter"
import { RootBoundary, islandElement } from "../context.ts"

const sources = new WeakMap<Element, { component: unknown; ctx: IslandContext }>()

const element = (el: Element, component: unknown, props: Record<string, unknown>, ctx: IslandContext) =>
  h(RootBoundary, { app: ctx.app, island: el, children: islandElement(component, props, ctx) })

/** Hydrates the island's server HTML in `el` as a root of its own. */
export function hydrateIsland(
  el: Element,
  component: unknown,
  props: Record<string, unknown>,
  ctx: IslandContext,
): void {
  sources.set(el, { component, ctx })
  hydrate(element(el, component, props, ctx), el)
}

/** Renders the island into `el` in place of the fallback it holds. */
export function mountIsland(el: Element, component: unknown, props: Record<string, unknown>, ctx: IslandContext): void {
  el.replaceChildren()
  sources.set(el, { component, ctx })
  render(element(el, component, props, ctx), el)
}

export function unmountIsland(el: Element): void {
  sources.delete(el)
  render(null, el)
}

/** Renders into the island's root again with new props, which keeps its state. */
export function updateIsland(el: Element, props: Record<string, unknown>): void {
  const source = sources.get(el)
  if (source) render(element(el, source.component, props, source.ctx), el)
}
