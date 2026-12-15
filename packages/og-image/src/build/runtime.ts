import { join } from "node:path"
import { DiagnosticError, type VirtualModule } from "hamur/kit"
import { HAMUR_E6107 } from "../diagnostics/HAMUR_E6107.ts"
import { HAMUR_E6125 } from "../diagnostics/HAMUR_E6125.ts"

const RASTER = join(import.meta.dir, "../raster")

/** Browser Rendering quick actions need this `compatibility_date` or a later one. */
export const QUICK_ACTIONS_DATE = "2026-03-24"

/** `#hamur/og-image/raster`: `Bun.WebView` in `hamur dev` and on bun with `runtime.bun`, the binding on cloudflare with `runtime.cloudflare`, else none. */
export function rasterModule(
  rasteriser: "webview" | "cloudflare" | undefined,
  dev: boolean,
  binding: string | undefined,
  module: Pick<VirtualModule, "importPath">,
): string {
  if (dev || rasteriser === "webview")
    return `import { webViewRaster } from ${JSON.stringify(module.importPath(join(RASTER, "bun.ts")))};\nexport default webViewRaster(${dev});\n`
  if (rasteriser === "cloudflare")
    return `import { cloudflareRaster } from ${JSON.stringify(module.importPath(join(RASTER, "cloudflare.ts")))};\nexport default cloudflareRaster(${JSON.stringify(binding)});\n`
  return "export default undefined;\n"
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** The build error of a merged `.output/wrangler.json` that lacks the browser binding or is too old for quick actions. */
export function wranglerProblem(wrangler: unknown, binding: string): DiagnosticError | undefined {
  const config = isRecord(wrangler) ? wrangler : {}
  const browser = config.browser
  if (!isRecord(browser) || browser.binding !== binding)
    return new DiagnosticError(HAMUR_E6107, { binding: JSON.stringify(binding) })
  const date = config.compatibility_date
  if (typeof date !== "string" || date < QUICK_ACTIONS_DATE)
    return new DiagnosticError(HAMUR_E6125, {
      required: QUICK_ACTIONS_DATE,
      found: typeof date === "string" ? date : "none",
    })
  return undefined
}
