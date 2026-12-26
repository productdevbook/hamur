import { hydrateOnAttribute, hydrateWrapper, lazyModule } from "hamur/adapter"
import type { HydrateOn, HydrateOnOptions } from "hamur/adapter"
import { renderAgainAfter } from "./island-html.ts"
import { repaintPage } from "./context.ts"

type Module<P> = { default: (props: P) => string }

const isServer = typeof document === "undefined"

/** An html page has no client components, so the component renders inline inside `<hamur-hydrate>` and `on` only names the attribute. */
export function defineLazyHydrationComponent<P extends object>(
  on: HydrateOn,
  loader: () => Promise<Module<P>>,
  options?: Omit<HydrateOnOptions, "signal">,
): (props: P & { onHydrated?: () => void }) => string {
  hydrateOnAttribute(on)
  const read = lazyModule(loader)
  let resolved: Module<P> | undefined
  let loading: Promise<Module<P>> | undefined
  const load = () =>
    (loading ??= loader().then(
      (loaded) => (resolved = loaded),
      (error: unknown) => {
        loading = undefined
        throw error
      },
    ))
  return ({ onHydrated: _, ...props }) => {
    const part = isServer ? read(renderAgainAfter) : resolved
    if (part) return hydrateWrapper(on, part.default(props as P))
    if (!isServer) void load().then(repaintPage, () => {})
    return hydrateWrapper(on, "")
  }
}
