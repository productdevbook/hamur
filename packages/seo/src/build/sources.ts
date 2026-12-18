import { isAbsolute } from "node:path"
import { DiagnosticError, useHamur, type HamurContext } from "hamur/kit"
import { HAMUR_E6432 } from "../diagnostics/HAMUR_E6432.ts"

const added = new WeakMap<HamurContext, string[]>()

/** `path` is a file whose default export, `defineSitemapSource(…)` of `@hamur/seo/server`, lists entries for the sitemap; it runs in process with the request's event. Call it in a module's setup. */
export function addSitemapSource(path: string): void {
  if (typeof path !== "string" || !isAbsolute(path) || !/\.(?:ts|m?js)$/.test(path))
    throw new DiagnosticError(HAMUR_E6432, { shown: typeof path === "string" ? JSON.stringify(path) : String(path) })
  const hamur = useHamur()
  const files = added.get(hamur) ?? []
  if (!files.includes(path)) files.push(path)
  added.set(hamur, files)
}

/** The files modules added, in the order they were added. */
export const sitemapSourcesOf = (hamur: HamurContext): string[] => added.get(hamur) ?? []
