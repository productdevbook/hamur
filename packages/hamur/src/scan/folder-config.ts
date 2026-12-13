import { metaEntries, transpiledScripts } from "./page-meta.ts"
import { exportedNames, ScanError } from "./pages.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const BUILD_KEYS = ["path", "alias", "redirect", "parents", "rules"]

/** A `_meta` file exports `meta`, no default, and sets no literal meta key. */
export async function checkFolderConfig(file: string, shown: string): Promise<void> {
  const exports = await exportedNames(file)
  if (exports.includes("default"))
    throw new ScanError(
      "HAMUR_E1117",
      `${shown} has a default export; a folder config exports meta: export const meta = { … } satisfies PageMeta`,
    )
  if (!exports.includes("meta")) throw new ScanError("HAMUR_E1118", diagnostic("HAMUR_E1118", { file: shown }))
  const literal = transpiledScripts(file, await Bun.file(file).text())
    .flatMap(metaEntries)
    .find((entry) => BUILD_KEYS.includes(entry.key))
  if (literal) throw new ScanError("HAMUR_E1119", diagnostic("HAMUR_E1119", { file: shown, key: literal.key }))
}
