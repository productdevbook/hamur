import type { HamurContext } from "hamur/kit"
import { checkPriority, type ResolvedFontsOptions } from "../options.ts"
import type { FontProvider } from "../types.ts"

/** The files of `fonts.providers` replace built-ins, then `fonts:providers` runs once in `modules:done`; `providers` is what the resolver reads, so it is changed in place. */
export function setupProviders(
  options: ResolvedFontsOptions,
  hamur: HamurContext,
  providers: Record<string, FontProvider>,
): void {
  hamur.hooks.hook("modules:done", async () => {
    const all: Record<string, FontProvider> = { ...providers, ...options.custom }
    await hamur.hooks.callHook("fonts:providers", all)
    for (const name of Object.keys(providers)) delete providers[name]
    Object.assign(providers, all)
    options.custom = {}
    checkPriority(options.priority, Object.keys(providers))
  })
}
