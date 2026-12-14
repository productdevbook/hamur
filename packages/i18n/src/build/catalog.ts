import { readFile, stat } from "node:fs/promises"
import { relative, resolve } from "node:path"
import { DiagnosticError, addTemplate, createResolver } from "hamur/kit"
import { catalogMissing } from "../options.ts"
import type { I18nSetup } from "../types.ts"
import { HAMUR_E5814 } from "../diagnostics/HAMUR_E5814.ts"
import { HAMUR_E5815 } from "../diagnostics/HAMUR_E5815.ts"

const DEFAULT_EXPORT = /\bexport\s+default\s+defineCatalog\s*\(/

/** `i18n.catalog`, read without running it; the build error when it names no file or its default export is not `defineCatalog({ … })`. */
export async function readCatalogFile(rootDir: string, catalog: string): Promise<string> {
  const path = resolve(rootDir, catalog)
  const found = await stat(path).catch(() => undefined)
  if (!found?.isFile()) throw new DiagnosticError(HAMUR_E5814, { text: catalogMissing(catalog) })
  const text = await readFile(path, "utf8")
  if (!DEFAULT_EXPORT.test(text)) throw new DiagnosticError(HAMUR_E5815, { relative: relative(rootDir, path) })
  return path
}

/** The loaders `#hamur/i18n/catalog` (browser) and `#hamur/i18n/catalog-server`, or `undefined`, and the server's `#hamur/i18n/catalog-source`. */
export const setupCatalog: I18nSetup = async (options, hamur) => {
  const path = options.catalog === undefined ? undefined : await readCatalogFile(hamur.options.rootDir, options.catalog)
  const r = createResolver(import.meta.url)
  addTemplate({
    filename: "i18n/catalog",
    getContents: (_hamur, module) =>
      path
        ? "export { loadCatalog as default } from " +
          JSON.stringify(module.importPath(r.resolve("../runtime/catalog-client.ts"))) +
          ";\n"
        : "export default undefined;\n",
  })
  addTemplate({
    filename: "i18n/catalog-server",
    server: true,
    getContents: (_hamur, module) =>
      path
        ? "export { loadCatalog as default } from " +
          JSON.stringify(module.importPath(r.resolve("../runtime/catalog-server.ts"))) +
          ";\n"
        : "export default undefined;\n",
  })
  addTemplate({
    filename: "i18n/catalog-source",
    server: true,
    getContents: (_hamur, module) =>
      "export default " +
      (path ? "() => import(" + JSON.stringify(module.importPath(path)) + ")" : "undefined") +
      ";\n",
  })
}
