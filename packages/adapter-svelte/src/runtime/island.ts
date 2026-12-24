import { flushSync, hydrate, mount, unmount } from "svelte"
import { ISLAND_ELEMENT, SLOT_ELEMENT } from "hamur/adapter"
import type { IslandContext } from "hamur/adapter"
import { islandSource } from "../island-source.ts"
import type { AppState } from "../contexts.ts"
import type { Source } from "../store.ts"
import { whileHydratingPage } from "../hydrating.ts"
import IslandRoot from "../IslandRoot.svelte"

const instances = new WeakMap<Element, Record<string, unknown>>()
const sources = new WeakMap<
  Element,
  {
    source: Source<AppState>
    component: unknown
    ctx: IslandContext
    kept: NonNullable<Parameters<typeof islandSource>[3]>
  }
>()

const options = (el: Element, component: unknown, props: Record<string, unknown>, ctx: IslandContext) => {
  const kept = {}
  const source = islandSource(component, props, ctx, kept)
  sources.set(el, { source, component, ctx, kept })
  return { target: el, props: { source, idPrefix: `${ctx.idPrefix}-`, island: el }, idPrefix: ctx.idPrefix }
}

/**
 * Svelte hydrates an `{@html}` as the nodes up to the next empty comment, and an inner island's own HTML holds such comments:
 * the nodes between the inner island's opening and closing comments are left out while the outer island hydrates. An island
 * inside the outer one's slot stays, as Svelte adopts the slot element whole.
 */
function setInnerIslandsAside(el: Element): () => void {
  const aside: Array<[ChildNode, ChildNode[]]> = []
  for (const inner of el.querySelectorAll(ISLAND_ELEMENT)) {
    if (
      inner.parentElement?.closest(`${ISLAND_ELEMENT}, ${SLOT_ELEMENT}`) !== el ||
      inner.getAttribute("on") === "only"
    )
      continue
    const open = inner.firstChild
    // `<svelte:element>` ends its children with an empty comment of its own, after the `{@html}` closing one.
    const close = inner.lastChild?.previousSibling
    if (!open || !close || open === close) continue
    const nodes: ChildNode[] = []
    for (let node = open.nextSibling; node && node !== close; node = node.nextSibling) nodes.push(node)
    for (const node of nodes) node.remove()
    aside.push([close, nodes])
  }
  return () => {
    for (const [close, nodes] of aside) close.before(...nodes)
  }
}

/** Hydrates the island's server HTML in `el` as a root of its own, its ids prefixed as the server prefixed them. */
export function hydrateIsland(
  el: Element,
  component: unknown,
  props: Record<string, unknown>,
  ctx: IslandContext,
): void {
  const restore = setInnerIslandsAside(el)
  try {
    instances.set(
      el,
      whileHydratingPage(() => hydrate(IslandRoot, options(el, component, props, ctx))),
    )
    flushSync()
  } finally {
    restore()
  }
}

/** Mounts the island into `el` in place of the fallback it holds. */
export function mountIsland(el: Element, component: unknown, props: Record<string, unknown>, ctx: IslandContext): void {
  el.replaceChildren()
  instances.set(el, mount(IslandRoot, options(el, component, props, ctx)))
  flushSync()
}

export function unmountIsland(el: Element): void {
  const instance = instances.get(el)
  instances.delete(el)
  sources.delete(el)
  if (instance) void unmount(instance)
}

/** Hands the island's root new props through its source, which keeps its state. */
export function updateIsland(el: Element, props: Record<string, unknown>): void {
  const own = sources.get(el)
  if (!own) return
  own.source.set(islandSource(own.component, props, own.ctx, own.kept).get())
  flushSync()
}
