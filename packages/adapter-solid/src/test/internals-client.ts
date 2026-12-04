// Run by internals.test.ts as `bun --conditions=browser`: the client build of solid-js/internal that lazy-hydration.ts reads.
export {}
const internal = await import("solid-js/internal")
const config = internal.sharedConfig as { hydrateWindow?: unknown }
const before = typeof config.hydrateWindow
internal.enableServerComponentHydration()
const hydrateWindow = config.hydrateWindow as ((...args: unknown[]) => unknown) | undefined
console.log(
  JSON.stringify({
    before,
    after: typeof hydrateWindow,
    arity: hydrateWindow?.length,
    createOwner: typeof internal.createOwner,
  }),
)
