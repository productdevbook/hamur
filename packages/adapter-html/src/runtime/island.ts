import type { IslandContext } from "hamur/adapter"
import { setServerHTML } from "hamur/adapter/server-html"
import type { HtmlIsland } from "../define-island.ts"

const cleanups = new WeakMap<Element, () => void>()

const components = new WeakMap<Element, unknown>()

function start(el: Element, component: unknown, props: Record<string, unknown>): void {
  components.set(el, component)
  const cleanup = (component as HtmlIsland<Record<string, unknown>>).hydrate(el, props)
  if (typeof cleanup === "function") cleanups.set(el, cleanup)
}

/** Hands the island's server HTML in `el` to its `hydrate`. */
export function hydrateIsland(
  el: Element,
  component: unknown,
  props: Record<string, unknown>,
  _ctx: IslandContext,
): void {
  start(el, component, props)
}

/** Writes the island's `render` into `el` in place of the fallback it holds, then hydrates it. */
export function mountIsland(
  el: Element,
  component: unknown,
  props: Record<string, unknown>,
  _ctx: IslandContext,
): void {
  el.replaceChildren()
  setServerHTML(el, (component as HtmlIsland<Record<string, unknown>>).render(props))
  start(el, component, props)
}

export function unmountIsland(el: Element): void {
  cleanups.get(el)?.()
  cleanups.delete(el)
  components.delete(el)
}

/** Calls the island's `update` with the new props, or, without one, writes its `render` again and hydrates it anew. */
export function updateIsland(el: Element, props: Record<string, unknown>): void {
  const component = components.get(el) as HtmlIsland<Record<string, unknown>> | undefined
  if (!component) return
  if (component.update) return component.update(el, props)
  cleanups.get(el)?.()
  cleanups.delete(el)
  setServerHTML(el, component.render(props))
  start(el, component, props)
}
