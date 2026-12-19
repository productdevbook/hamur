import { createError, type HamurError, type HeadInput, type SeoMetaInput } from "hamur/app"
import type { CollectionItem } from "../index.ts"
import { rawPath } from "../runtime/raw-path.ts"
import { pageSource } from "../runtime/page-source.ts"
import type { PageEntry, PageFields } from "../types.ts"
import { DiagnosticError } from "hamur/adapter"
import { loadDocument } from "hamur/adapter/documents"
import { HAMUR_E5374 } from "../diagnostics/HAMUR_E5374.ts"

/** What `useContentPage(N)` finds: the page fields of the collection's item type, `PageEntry` while typegen has written none. */
export type ContentPage<N extends string> = Extract<CollectionItem<N>, PageFields>

export const pageKey = (collection: string, path: string): string => `content:${collection}:${path}`

/** A data collection has no paths. */
export function checkPageCollection(collection: string): void {
  const { types } = pageSource()
  if (Object.hasOwn(types, collection) && types[collection] === "data")
    throw new DiagnosticError(HAMUR_E5374, { collection: JSON.stringify(collection) })
}

/** The route path as an entry's `path` writes it: without the slash that `app.trailingSlash: "always"` adds. */
export function entryPath(path: string): string {
  return path.replace(/\/+$/, "") || "/"
}

/** The entry of `collection` whose `path` is `path`, once the component files its body names are loaded; `null` (a value the payload keeps) when there is none. */
export async function loadPage(collection: string, path: string): Promise<PageEntry | null> {
  const entry = (await pageSource().query(collection).path(entryPath(path)).first()) ?? null
  if (entry?.body) await loadDocument(entry.body)
  return entry
}

/** The entry's `seo` with `title` and `description` from the entry when `seo` has none. */
export function pageSeo(entry: PageFields | null | undefined): SeoMetaInput {
  if (!entry) return {}
  const { seo } = entry
  return { ...seo, title: seo.title ?? entry.title, description: seo.description ?? entry.description } as SeoMetaInput
}

/** The head `link` to the page's Markdown copy; none unless `content.raw` is on. */
export function pageHead(entry: PageFields | null | undefined): HeadInput {
  const { rawBase } = pageSource()
  if (!entry || rawBase === undefined) return {}
  return {
    link: [{ rel: "alternate", type: "text/markdown", href: `${rawBase.replace(/\/$/, "")}${rawPath(entry.path)}` }],
  }
}

export interface PageRead {
  data: PageEntry | null | undefined
  error: HamurError | undefined
  status: string
}

/** The entry of a settled read; a failed read throws its error and a settled read without an entry the 404. `undefined` while the entry loads. */
export function settledPage(path: string, { data, error, status }: PageRead): PageEntry | undefined {
  if (error) throw error
  if (status !== "success") return undefined
  if (!data) throw createError({ status: 404, message: `Page not found: ${path}` })
  return data
}
