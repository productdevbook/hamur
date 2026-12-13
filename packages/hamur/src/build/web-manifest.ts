import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { stat } from "node:fs/promises"
import { MANIFEST_FILE } from "../shared/manifest.ts"
import type { HamurContext } from "./context.ts"
import { findPublicFile } from "./layers.ts"

/** `public/manifest.webmanifest` and `app.manifest` are two homes for one manifest. */
export async function checkManifest({ options }: HamurContext): Promise<void> {
  if (!options.app.manifest) return
  const found = findPublicFile(options, MANIFEST_FILE)
  const file =
    found !== undefined &&
    (await stat(found).then(
      (info) => info.isFile(),
      () => false,
    ))
  if (file) throw new DiagnosticError("HAMUR_E1379", diagnostic("HAMUR_E1379", {}))
}
