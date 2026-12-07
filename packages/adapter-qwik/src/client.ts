import type { ClientContext } from "hamur/adapter"
import { setClientContext } from "./client-context.ts"
import { NAVIGATION_EVENT, UPDATE_EVENT, type UpdateDetail, navigationOf } from "./store.ts"

let unsubscribe: (() => void) | undefined

function follow(ctx: ClientContext): void {
  setClientContext(ctx)
  unsubscribe?.()
  unsubscribe = ctx.navigator.subscribe(() =>
    document.dispatchEvent(new CustomEvent(NAVIGATION_EVENT, { detail: navigationOf(ctx.navigator.get()) })),
  )
}

/** The server's document resumes through qwikloader on its first event: nothing hydrates, the client keeps the context. */
export function hydrate(ctx: ClientContext): void {
  follow(ctx)
}

/** A route rendered in the browser only: Qwik renders every component of it into the root, and qwikloader, which the server did not send, dispatches its events. */
export async function mount(ctx: ClientContext): Promise<void> {
  const [{ jsx, render }, { HamurQwikApp }] = await Promise.all([
    import("@qwik.dev/core"),
    import("./app.tsx"),
    import("@qwik.dev/core/qwikloader.js"),
  ])
  follow(ctx)
  ctx.setRootHTML("")
  await render(ctx.root, jsx(HamurQwikApp, {}), { serverData: { hamur: ctx } })
}

/** Hands the new tree, route and data to the root's `hamur-update` listener, which qwikloader resumes if needed; resolves once Qwik rendered them. */
export function update(ctx: ClientContext): Promise<void> {
  setClientContext(ctx)
  return new Promise((resolve, reject) => {
    const detail: UpdateDetail = { ctx, done: (error) => (error === undefined ? resolve() : reject(error)) }
    document.dispatchEvent(new CustomEvent(UPDATE_EVENT, { detail }))
  })
}
