import { Errored, createComponent, createSignal, untrack } from "solid-js"
import type { Accessor } from "solid-js"
import { hydrate, render } from "@solidjs/web"
import type { JSX } from "@solidjs/web"
import { reportIslandError } from "hamur/adapter"
import type { IslandContext } from "hamur/adapter"
import type { AppState } from "../contexts.ts"
import { IslandRoot, islandState, type IslandSlot } from "../island-state.ts"
import { trustTemplates } from "./trusted.ts"

const disposers = new WeakMap<Element, () => void>()

const updaters = new WeakMap<Element, (props: Record<string, unknown>) => void>()

/** The island's root inside the `Errored` the server's `renderComponent` also renders, so the keys agree; a failure reports and renders nothing. */
const root = (el: Element, component: unknown, props: Record<string, unknown>, ctx: IslandContext) => {
  const kept: IslandSlot = {}
  const [state, setState] = createSignal<AppState>(islandState(component, props, ctx, kept))
  updaters.set(el, (own) => setState(islandState(component, own, ctx, kept, true)))
  return (): JSX.Element =>
    createComponent(Errored, {
      fallback: (error: Accessor<unknown>) => {
        reportIslandError(ctx.app, el, untrack(error), { render: true })
        return undefined
      },
      get children() {
        return createComponent(IslandRoot, { state })
      },
    })
}

/** Hydrates the island's server HTML in `el` as a root of its own, its hydration keys under `<idPrefix>-`. */
export function hydrateIsland(
  el: Element,
  component: unknown,
  props: Record<string, unknown>,
  ctx: IslandContext,
): void {
  trustTemplates()
  // Solid marks the page's hydration done once it settles, after which `hydrate` renders anew; each island still hydrates its own server HTML.
  const marks = globalThis as { _$HY?: { done?: boolean } }
  if (marks._$HY) marks._$HY.done = false
  disposers.set(el, hydrate(root(el, component, props, ctx), el, { renderId: `${ctx.idPrefix}-` }))
}

/** Renders the island into `el` in place of the fallback it holds. */
export function mountIsland(el: Element, component: unknown, props: Record<string, unknown>, ctx: IslandContext): void {
  trustTemplates()
  el.replaceChildren()
  disposers.set(el, render(root(el, component, props, ctx), el))
  // Solid's hydration script holds back a click whose nearest `_hk` element has not hydrated until it does; the island's element and the page around it never hydrate.
  const marks = globalThis as { _$HY?: { completed?: WeakSet<Element> | null } }
  const held = el.closest("[_hk]")
  if (held) marks._$HY?.completed?.add(held)
}

export function unmountIsland(el: Element): void {
  disposers.get(el)?.()
  disposers.delete(el)
  updaters.delete(el)
}

/** Gives the island's root a new state with the new props, which keeps the state its components hold. */
export function updateIsland(el: Element, props: Record<string, unknown>): void {
  updaters.get(el)?.(props)
}
