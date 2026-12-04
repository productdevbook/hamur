import { flushSync, hydrate as hydrateRoot, mount as mountRoot, settled } from "svelte"
import { setAdapterInstance } from "hamur/adapter"
import type { ClientContext } from "hamur/adapter"
import { appSource, appState } from "../context.ts"
import type { AppState } from "../context.ts"
import type { Source } from "../store.ts"
import Root from "../Root.svelte"
import { whileHydratingPage } from "../hydrating.ts"
import { devHydration } from "./hydration.ts"
import ServerComponent from "../ServerComponentClient.svelte"
import { withServer } from "../server-component.ts"
import ClientComponent from "../ClientComponent.svelte"
import type { Component } from "svelte"

export { installKeepAlive } from "../context.ts"

let source: Source<AppState> | undefined

function watchError(ctx: ClientContext, current: Source<AppState>): void {
  ;(ctx.app as AppState["app"]).error?.subscribe?.(() => current.set({ ...current.get() }))
}

export async function hydrate(ctx: ClientContext): Promise<void> {
  await setAdapterInstance(ctx.app, null)
  source = appSource(ctx)
  watchError(ctx, source)
  const watch = devHydration.watch?.(ctx.root)
  try {
    whileHydratingPage(() => hydrateRoot(Root, { target: ctx.root, props: { source } }))
  } finally {
    watch?.done()
  }
  await settled()
  flushSync()
}

export async function mount(ctx: ClientContext): Promise<void> {
  await setAdapterInstance(ctx.app, null)
  source = appSource(ctx)
  watchError(ctx, source)
  mountRoot(Root, { target: ctx.root, props: { source } })
  flushSync()
}

export function update(ctx: ClientContext): void {
  if (!source) throw new Error("update() called before hydrate() or mount()")
  source.set(appState(ctx))
  flushSync()
}

/** The client side of a client-only component: nothing in the hydration render, the file's chunk once mounted. */
export function clientComponent(
  load: () => Promise<{ default: Component<Record<string, unknown>> }>,
): Component<Record<string, unknown>> {
  return withServer(ClientComponent, { load })
}

/** The client side of a server-only component: the server HTML, never hydrated; a new props text fetches it anew. */
export function serverComponent(name: string): Component<Record<string, unknown>> {
  return withServer(ServerComponent, { name })
}
