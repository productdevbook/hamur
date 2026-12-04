import type { HamurEvent } from "hamur/server"
import { serverI18n, translationOf, type ServerTranslation } from "./context.ts"

export { preferredLocale, preferredLocaleList } from "./preferred.ts"
export { i18nRedirect } from "./redirect.ts"
export { defineCatalog, type CatalogDefinition } from "../runtime/catalog.ts"

/** The translator of `event.context.locale`, or of the locale the middleware would have set. */
export async function useTranslation(event: HamurEvent): Promise<ServerTranslation> {
  return translationOf(await serverI18n(), event)
}
