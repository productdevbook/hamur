import { h, hydrate as hydrateInto, render } from "preact"
import { reportClientError, setAdapterInstance } from "hamur/adapter"
import type { ClientContext } from "hamur/adapter"
import { clientFallbackIds } from "hamur/adapter"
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

export async function hydrate(ctx: ClientContext): Promise<void> {
  await (starting = setAdapterInstance(ctx.app, null))
  container = ctx.root
  for (const id of Array.isArray(ctx.payload.clientFallback) ? ctx.payload.clientFallback : [])
    clientFallbackIds.add(String(id))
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
