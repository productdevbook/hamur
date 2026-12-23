import { createElement, useLayoutEffect, type ReactNode } from "react"
import { createRoot, hydrateRoot, type Root } from "react-dom/client"
import { reportIslandError } from "hamur/adapter"
import type { IslandContext } from "hamur/adapter"
import { islandElement } from "../island-element.ts"

const roots = new WeakMap<Element, Root>()
const sources = new WeakMap<Element, { component: unknown; ctx: IslandContext }>()
/** A `render` or `unmount` of a root before its hydration commits makes React drop the server HTML and report error 424, so both wait for that commit. */
const unhydrated = new WeakMap<Element, (() => void)[]>()

function release(el: Element): void {
  const held = unhydrated.get(el)
  unhydrated.delete(el)
  // Called from React's commit, where a root cannot unmount synchronously.
  if (held) queueMicrotask(() => held.forEach((run) => run()))
}

function Hydrated({ el, children }: { el: Element; children?: ReactNode }): ReactNode {
  useLayoutEffect(() => release(el), [el])
  return children
}

function afterHydration(el: Element, run: () => void): void {
  const held = unhydrated.get(el)
  if (held) held.push(run)
  else run()
}

const tree = (el: Element, component: unknown, props: Record<string, unknown>, ctx: IslandContext) =>
  createElement(Hydrated, { el }, islandElement(component, props, ctx))

const options = (el: Element, ctx: IslandContext) => ({
  identifierPrefix: ctx.idPrefix,
  onUncaughtError: (error: unknown) => {
    release(el)
    reportIslandError(ctx.app, el, error, { render: true })
  },
  onRecoverableError: (error: unknown) => {
    reportIslandError(ctx.app, el, error, { render: false })
    if (typeof reportError === "function") reportError(error)
    else console.error(error)
  },
})

/** Hydrates the island's server HTML in `el` as a root of its own; resolves once React committed it, or failed to. */
export function hydrateIsland(
  el: Element,
  component: unknown,
  props: Record<string, unknown>,
  ctx: IslandContext,
): Promise<void> {
  unhydrated.set(el, [])
  roots.set(el, hydrateRoot(el, tree(el, component, props, ctx), options(el, ctx)))
  sources.set(el, { component, ctx })
  return new Promise((resolve) => afterHydration(el, resolve))
}

/** Renders the island into `el`, which holds no server HTML of it. */
export function mountIsland(el: Element, component: unknown, props: Record<string, unknown>, ctx: IslandContext): void {
  const root = createRoot(el, options(el, ctx))
  root.render(tree(el, component, props, ctx))
  roots.set(el, root)
  sources.set(el, { component, ctx })
}

export function unmountIsland(el: Element): void {
  afterHydration(el, () => {
    roots.get(el)?.unmount()
    roots.delete(el)
    sources.delete(el)
  })
}

/** Renders the island's root again with new props, which keeps its state. */
export function updateIsland(el: Element, props: Record<string, unknown>): void {
  afterHydration(el, () => {
    const source = sources.get(el)
    if (source) roots.get(el)?.render(tree(el, source.component, props, source.ctx))
  })
}
