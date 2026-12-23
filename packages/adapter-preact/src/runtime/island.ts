import { h, hydrate, render } from "preact"
import { reportIslandError } from "hamur/adapter"
import type { IslandContext } from "hamur/adapter"
import { islandElement } from "../island-element.ts"
import { RootBoundary } from "../root-boundary.ts"

const sources = new WeakMap<Element, { component: unknown; ctx: IslandContext }>()

const element = (el: Element, component: unknown, props: Record<string, unknown>, ctx: IslandContext) =>
  h(RootBoundary, {
    report: (error) => reportIslandError(ctx.app, el, error, { render: true }),
    children: islandElement(component, props, ctx),
  })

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
