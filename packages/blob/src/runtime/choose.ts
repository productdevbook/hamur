import { DiagnosticError } from "hamur/server/internal"
import type { ResolvedBlobDriver } from "../types.ts"
import { HAMUR_E5212 } from "../diagnostics/HAMUR_E5212.ts"
import { HAMUR_E5213 } from "../diagnostics/HAMUR_E5213.ts"

/** The driver of this run: `prerender` (`blob.dev`, else the build's driver) while prerendering, else `config`. */
export function chooseDriver(
  prerendering: boolean,
  config: ResolvedBlobDriver | null,
  prerender: ResolvedBlobDriver | null,
): ResolvedBlobDriver {
  const chosen = prerendering ? prerender : config
  if (!chosen)
    throw new DiagnosticError(HAMUR_E5212, { text: "@hamur/blob has no driver for this preset; set blob.driver" })
  // the prerender runs the server in the build's Bun process, where no R2 binding exists
  if (prerendering && chosen.driver === "cloudflare-r2") {
    throw new DiagnosticError(HAMUR_E5213, {
      text: '@hamur/blob: the "cloudflare-r2" driver cannot run in the prerender (it runs on: cloudflare); set blob.dev',
    })
  }
  return chosen
}
