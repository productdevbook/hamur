import { h, hydrate as hydrateInto, render } from "preact"
import { reportClientError, setAdapterInstance } from "hamur/adapter"
import type { ClientContext } from "hamur/adapter"
import { clientFallbackIds, holdPendingParts } from "hamur/adapter"
import { buildElement } from "../context.ts"
import { RootBoundary } from "../root-boundary.ts"
import { devHydration } from "./hydration.ts"

export { installKeepAlive } from "../context.ts"

let container: Element | undefined
let starting: Promise<void> | undefined

export const hydrationCanBeAborted = true

function element(ctx: ClientContext) {
  return h(RootBoundary, {
    report: (error) => reportClientError(ctx.app, error, { render: true }),
    children: buildElement(ctx),
  })
}

/** A vnode under the names of preact 11's build: `_children`, `_flags` and its component's `_excess`. */
interface HydratedNode {
  __k?: Array<HydratedNode | null> | null
  __u: number
  __c?: { __z?: Node } | null
}
const SUSPENDED = 128

/** Where the parts start that suspended while they hydrated: preact keeps the server's nodes and the vnode's flag until they resume. */
function suspended(node: HydratedNode | null | undefined, starts: Node[] = []): Node[] {
  if (!node) return starts
  if (node.__u & SUSPENDED) {
    if (node.__c?.__z) starts.push(node.__c.__z)
  } else for (const child of node.__k ?? []) suspended(child, starts)
  return starts
}

export async function hydrate(ctx: ClientContext): Promise<void> {
  await (starting = setAdapterInstance(ctx.app, null))
  container = ctx.root
  for (const id of Array.isArray(ctx.payload.clientFallback) ? ctx.payload.clientFallback : [])
    clientFallbackIds.add(String(id))
  const { root } = ctx
  holdPendingParts(() => suspended((root as unknown as HydratedNode).__k as unknown as HydratedNode))
  const watch = devHydration.watch?.(container)
  hydrateInto(element(ctx), container)
  watch?.done()
}

export async function mount(ctx: ClientContext): Promise<void> {
  await (starting = setAdapterInstance(ctx.app, null))
  container = ctx.root
  render(element(ctx), container)
}

export function update(ctx: ClientContext): void | Promise<void> {
  if (!container && starting) return starting.then(() => update(ctx))
  if (!container) throw new Error("update() called before hydrate() or mount()")
  render(element(ctx), container)
}
