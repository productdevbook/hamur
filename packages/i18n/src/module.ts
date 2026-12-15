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
import { HAMUR_E5802 } from "./diagnostics/HAMUR_E5802.ts"
import { HAMUR_E5803 } from "./diagnostics/HAMUR_E5803.ts"
import { HAMUR_E5804 } from "./diagnostics/HAMUR_E5804.ts"
import { HAMUR_E5805 } from "./diagnostics/HAMUR_E5805.ts"

/** The options each context's setup resolved, for `runI18nCommand`. */
export const resolvedOptions = new WeakMap<HamurContext, ResolvedI18nOptions>()

/** The presets whose CDN keeps an `isr` answer by path, not host. */
export const PATH_KEYED_ISR = new Set(["vercel", "netlify"])

const isIsr = (rule: unknown): boolean => {
  const isr = (rule as { isr?: unknown } | undefined)?.isr
  return isr === true || (typeof isr === "number" && isr > 0)
}

function checkDomainHosting(hamur: HamurContext): void {
  const { preset, app, routeRules } = hamur.options
  if (isStaticPreset(preset)) throw new DiagnosticError(HAMUR_E5802, {})
  if (app.origin !== undefined) throw new DiagnosticError(HAMUR_E5803, {})
  if (!PATH_KEYED_ISR.has(preset)) return
  for (const [pattern, rule] of Object.entries(routeRules)) {
    if ((Array.isArray(rule) ? rule : [rule]).some(isIsr))
      throw new DiagnosticError(HAMUR_E5804, { preset, pattern: JSON.stringify(pattern) })
  }
}

export default defineModule<I18nOptions>({
  meta: { name: "i18n", configKey: "i18n" },
  async setup(input, hamur) {
    const options = resolveOptions(input)
    if (options.domains) checkDomainHosting(hamur)
    if (options.catalog !== undefined && isStaticPreset(hamur.options.preset))
      throw new DiagnosticError(HAMUR_E5805, {})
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
