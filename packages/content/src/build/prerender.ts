import type { HamurContext } from "hamur/kit"
import type { ContentConfig, ContentEntry, ContentOptions, PageEntry } from "../types.ts"
import { DiagnosticError, runtimeName } from "hamur/kit"
import { isOpen } from "../runtime/grant.ts"
import { HAMUR_E5334 } from "../diagnostics/HAMUR_E5334.ts"
import { HAMUR_E5397 } from "../diagnostics/HAMUR_E5397.ts"
import { buildsRows, dbCollections } from "./db.ts"

/** `content.prerender`, `true` by default on a static preset. */
export function resolvePrerender(value: unknown, preset: string): boolean {
  if (value === undefined) return runtimeName(preset) === "static"
  if (typeof value !== "boolean") throw new DiagnosticError(HAMUR_E5334, { value: JSON.stringify(value) })
  return value
}

/** The `path` of every entry of every page collection that everyone reads, drafts left out. */
export function pagePaths(config: ContentConfig, index: Record<string, ContentEntry[]>): string[] {
  const paths: string[] = []
  for (const [name, collection] of Object.entries(config.collections)) {
    if (collection.type !== "page" || !isOpen(collection)) continue
    for (const entry of (index[name] ?? []) as PageEntry[]) if (!entry.draft) paths.push(entry.path)
  }
  return paths
}

/** Adds the page paths to the prerender routes, which `hamur generate` then writes. */
export function setupPrerender(
  options: ContentOptions,
  config: ContentConfig,
  entries: () => Promise<Record<string, ContentEntry[]>>,
  hamur: HamurContext,
): void {
  if (!resolvePrerender(options.prerender, hamur.options.preset)) return
  const [rows] = buildsRows(hamur) ? [] : dbCollections(config).filter(([, { type }]) => type === "page")
  if (rows) throw new DiagnosticError(HAMUR_E5397, { name: rows[0] })
  hamur.hooks.hook("prerender:routes", async (routes) => {
    for (const path of pagePaths(config, await entries())) routes.add(path)
  })
}
