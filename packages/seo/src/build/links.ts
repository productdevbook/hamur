import type { HamurContext } from "hamur/kit"
import { createLinkChecker } from "../links/check.ts"
import { resolveLinkChecker } from "../links/options.ts"
import type { SeoConfig } from "../types.ts"

/** The link rules over every page the prerender writes, reported in `prerender:done`. */
export function setupLinkChecker(value: SeoConfig["linkChecker"], hamur: HamurContext): void {
  const options = resolveLinkChecker(value)
  if (!options) return
  const checker = createLinkChecker(hamur, options)
  hamur.hooks.hook("prerender:page", checker.page)
  hamur.hooks.hook("prerender:done", checker.done)
}
