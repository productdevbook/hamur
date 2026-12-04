import { DiagnosticError, defineModule, type HamurContext } from "hamur/kit"
import { setupCatalog } from "./build/catalog.ts"
import { setupHead } from "./build/head.ts"
import { setupMessages } from "./build/messages.ts"
import { isStaticPreset, setupPrerender } from "./build/prerender.ts"
import { setupRoutes } from "./build/routes.ts"
import { setupTypes } from "./build/types.ts"
import { resolveOptions } from "./options.ts"
import { setupServer } from "./server/setup.ts"
import type { I18nOptions, ResolvedI18nOptions } from "./types.ts"

/** The options each context's setup resolved, for `runI18nCommand`. */
export const resolvedOptions = new WeakMap<HamurContext, ResolvedI18nOptions>()

/** One static host serves one domain. */
export const DOMAIN_STATIC = "i18n: locales[].domain needs a server preset (static serves one host)"

/** A static host has no server to call `load` or answer `_hamur/i18n/<code>`. */
export const CATALOG_STATIC = "i18n.catalog needs a server preset (static has no server to load the catalog)"

/** `getRequestURL` answers the public origin's host for every request, so no other domain is ever seen. */
export const DOMAIN_ORIGIN = "i18n: locales[].domain cannot be used with app.origin, which gives every request one host"

/** The presets whose CDN keeps an `isr` answer by path, not host. */
export const PATH_KEYED_ISR = new Set(["vercel", "netlify"])

export const domainIsrError = (preset: string, pattern: string): string =>
  "i18n: locales[].domain cannot be used with an isr route rule on the " +
  preset +
  " preset (" +
  JSON.stringify(pattern) +
  "); its ISR cache keys on the path, not the host"

const isIsr = (rule: unknown): boolean => {
  const isr = (rule as { isr?: unknown } | undefined)?.isr
  return isr === true || (typeof isr === "number" && isr > 0)
}

function checkDomainHosting(hamur: HamurContext): void {
  const { preset, app, routeRules } = hamur.options
  if (isStaticPreset(preset)) throw new DiagnosticError("HAMUR_E5802", DOMAIN_STATIC)
  if (app.origin !== undefined) throw new DiagnosticError("HAMUR_E5803", DOMAIN_ORIGIN)
  if (!PATH_KEYED_ISR.has(preset)) return
  for (const [pattern, rule] of Object.entries(routeRules)) {
    if ((Array.isArray(rule) ? rule : [rule]).some(isIsr))
      throw new DiagnosticError("HAMUR_E5804", domainIsrError(preset, pattern))
  }
}

export default defineModule<I18nOptions>({
  meta: { name: "i18n", configKey: "i18n" },
  async setup(input, hamur) {
    const options = resolveOptions(input)
    if (options.domains) checkDomainHosting(hamur)
    if (options.catalog !== undefined && isStaticPreset(hamur.options.preset))
      throw new DiagnosticError("HAMUR_E5805", CATALOG_STATIC)
    await setupRoutes(options, hamur)
    await setupMessages(options, hamur)
    await setupCatalog(options, hamur)
    await setupServer(options, hamur)
    await setupHead(options, hamur)
    await setupPrerender(options, hamur)
    await setupTypes(options, hamur)
    resolvedOptions.set(hamur, options)
  },
})
