import type { LoadContext } from "hamur/app"
import type { ServerTranslation } from "./server/context.ts"
import type { Translator } from "./types.ts"
import { serverCatalog } from "./runtime/catalog-loader.ts"
import {
  configOf,
  contextLocale,
  loadRuntime,
  readsRequestLocale,
  routeBaseName,
  routeLoadOf,
} from "./runtime/locale.ts"
import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E5837 } from "hamur/diagnostics/i18n/HAMUR_E5837"

/**
 * The translator of the locale a `load` renders in, on both sides. On the server `ctx.event.context.locale`, as
 * `useTranslation(event)` of `@hamur/i18n/server`; in the browser the app's locale, its messages loaded first.
 */
export async function useTranslation(ctx: LoadContext): Promise<ServerTranslation> {
  const i18n = loadRuntime.current
  if (!i18n) throw new DiagnosticError(HAMUR_E5837, {})
  const { event, route } = ctx
  const { code } =
    contextLocale(i18n, event?.context) ?? (readsRequestLocale(i18n) ? i18n.locale : i18n.localeOf(route.path))
  const loadRoute = routeLoadOf(i18n)
  const catalog = event ? serverCatalog() : undefined
  await Promise.all([
    loadRoute ? loadRoute(code, route.name ? routeBaseName(route.name) : undefined) : i18n.load(code),
    catalog?.(code, { event, baseURL: configOf(i18n).baseURL ?? "/" }),
  ])
  const { locale, t, n, d, dynamic } = i18n.translator(code)
  return {
    locale,
    t: Object.assign(
      ((key: string, ...args: unknown[]) =>
        (t as (key: string, ...args: unknown[]) => string)(key, ...args)) as Translator["t"],
      { dynamic },
    ),
    n,
    d,
  }
}
