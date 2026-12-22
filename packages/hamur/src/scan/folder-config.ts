import { metaEntries, setFolderSsr, transpiledScripts } from "./page-meta.ts"
import { exportedNames, ScanError } from "./pages.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const BUILD_KEYS = ["path", "alias", "redirect", "parents", "rules", "hydrate", "serverOnly", "dynamicParams"]

/** A `_meta` file exports `meta`, no default, and sets no literal meta key; its `ssr` is kept for the pages below it. */
export async function checkFolderConfig(file: string, shown: string): Promise<void> {
  const exports = await exportedNames(file)
  if (exports.includes("default")) throw new ScanError("HAMUR_E1117", diagnostic("HAMUR_E1117", { file: shown }))
  if (!exports.includes("meta")) throw new ScanError("HAMUR_E1118", diagnostic("HAMUR_E1118", { file: shown }))
  const entries = transpiledScripts(file, await Bun.file(file).text()).flatMap(metaEntries)
  const literal = entries.find((entry) => BUILD_KEYS.includes(entry.key))
  if (literal) throw new ScanError("HAMUR_E1119", diagnostic("HAMUR_E1119", { file: shown, key: literal.key }))
  setFolderSsr(file, entries)
}
