/// <reference path="../env.d.ts" />
import source from "#hamur/i18n/catalog-source"
import { locales, syntax } from "#hamur/i18n/options"
import { useStorage, type HamurEvent } from "hamur/server"
import { answerCatalog, createCatalogCache, type CatalogDefinition, type CatalogStorage } from "./catalog.ts"
import type { CatalogFrom } from "./catalog-loader.ts"
import { messageStore } from "./messages.ts"
import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E5838 } from "hamur/diagnostics/i18n/HAMUR_E5838"

async function definition(): Promise<CatalogDefinition> {
  const loaded = source ? (await source()).default : undefined
  if (typeof (loaded as CatalogDefinition | undefined)?.load !== "function") throw new DiagnosticError(HAMUR_E5838, {})
  return loaded as CatalogDefinition
}

const storage = (): CatalogStorage => {
  const kept = useStorage("cache")
  return { getItem: (key) => kept.getItem(key), setItem: (key, value, options) => kept.setItem(key, value, options) }
}

const cache = createCatalogCache({
  definition,
  syntax,
  codes: locales.map((locale) => locale.code),
  store: messageStore,
  storage,
  warn: (line) => console.warn(line),
})

/** The run-time catalog of `code`, in `messageStore` for the render of `from.event`. */
export async function loadCatalog(code: string, from: CatalogFrom): Promise<string | undefined> {
  const entry = await cache.ensure(code, from.event)
  return entry && !entry.failed ? entry.version : undefined
}

export const catalogAnswer = (event: HamurEvent): Promise<Response> => answerCatalog(event.request, cache, event)
