import { hydrateOnAttribute, hydrateWrapper, markWaiting } from "hamur/adapter"
import type { HydrateOn, HydrateOnOptions } from "hamur/adapter"
import { currentState, repaintPage } from "./context.ts"

type Module<P> = { default: (props: P) => string }

const isServer = typeof document === "undefined"
const pending = new Set<Promise<unknown>>()

/** Pages render synchronously, so `render` awaits the lazy modules still loading before each pass. */
export function lazyModules(): Promise<unknown> | undefined {
  return pending.size ? Promise.allSettled(pending) : undefined
}

/** An html page has no client components, so the component renders inline inside `<hamur-hydrate>` and `on` only names the attribute. */
export function defineLazyHydrationComponent<P extends object>(
  on: HydrateOn,
  loader: () => Promise<Module<P>>,
  options?: Omit<HydrateOnOptions, "signal">,
): (props: P & { onHydrated?: () => void }) => string {
  hydrateOnAttribute(on)
  let resolved: Module<P> | undefined
  let failed: { error: unknown } | undefined
  let loading: Promise<Module<P>> | undefined
  const load = (): Promise<Module<P>> => {
    if (loading) return loading
    const current = (loading = loader().then(
      (loaded) => (resolved = loaded),
      (error: unknown) => {
        if (isServer) failed = { error }
        loading = undefined
        throw error
      },
    ))
    if (isServer) {
      pending.add(current)
      void current.then(
        () => pending.delete(current),
        () => pending.delete(current),
      )
    }
    return current
  }
  if (isServer) void load().catch(() => {})
  return ({ onHydrated: _, ...props }) => {
    if (resolved) return hydrateWrapper(on, resolved.default(props as P))
    if (failed) throw failed.error
    const promise = load()
    if (isServer) {
      const app = currentState()?.app
      if (app) markWaiting(app.asyncData)
      void promise.catch(() => {})
    } else void promise.then(repaintPage, () => {})
    return hydrateWrapper(on, "")
  }
}
