import type { HamurEvent } from "hamur/server"
import type { HamurLocale, I18nRouteLocation } from "../types.ts"
import { localePathOf, serverI18n, translationOf, type ServerTranslation } from "./context.ts"

export { preferredLocale, preferredLocaleList } from "./preferred.ts"
export { i18nRedirect } from "./redirect.ts"
export { defineCatalog, type CatalogDefinition } from "../runtime/catalog.ts"

/** The translator of `event.context.locale`, or of the locale the middleware would have set. */
export async function useTranslation(event: HamurEvent): Promise<ServerTranslation> {
  return translationOf(await serverI18n(), event)
}

/** `localePath(to, code)` of a render, for the request: the app path of the page in `code`, absolute when `i18n.domains` gives `code` another host than the request's. */
export async function localePath(
  event: HamurEvent,
  to: string | I18nRouteLocation,
  code: HamurLocale,
): Promise<string> {
  return localePathOf(await serverI18n(), event, to, code)
}
