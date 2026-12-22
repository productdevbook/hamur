import { flushSync, hydrate as hydrateRoot, mount as mountRoot, settled } from "svelte"
import { setAdapterInstance } from "hamur/adapter"
import type { ClientContext } from "hamur/adapter"
import { appSource, appState } from "../context.ts"
import type { AppState } from "../context.ts"
import type { Source } from "../store.ts"
import Root from "../Root.svelte"
import { whileHydratingPage } from "../hydrating.ts"
import { devHydration } from "./hydration.ts"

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
