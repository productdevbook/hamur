import { useLogger } from "hamur/server"
import { wrapperDocument } from "../document.ts"
import { isPng, type RasterJob, type RuntimeRaster } from "./job.ts"
import { createLimit, LOAD_TIMEOUT, loadTimeoutMessage, MAX_RENDERS, withTimeout } from "./limit.ts"
import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E6118 } from "hamur/diagnostics/og-image/HAMUR_E6118"
import { HAMUR_E6119 } from "hamur/diagnostics/og-image/HAMUR_E6119"

/** What the rasteriser uses of a Browser Rendering binding. */
export interface BrowserBinding {
  quickAction(
    action: "screenshot",
    options: { html: string; viewport: { width: number; height: number } },
  ): Promise<unknown>
}

export function browserBinding(value: unknown): BrowserBinding | undefined {
  return typeof value === "object" &&
    value !== null &&
    typeof (value as Partial<BrowserBinding>).quickAction === "function"
    ? (value as BrowserBinding)
    : undefined
}

/** One screenshot of the wrapper document by the binding's quick action, read as a `Response`. */
export async function quickScreenshot(browser: BrowserBinding, job: RasterJob, origin: string): Promise<Uint8Array> {
  const html = wrapperDocument({ html: job.html, width: job.width, height: job.height, origin, baseURL: job.baseURL })
  const answer = await browser.quickAction("screenshot", { html, viewport: { width: job.width, height: job.height } })
  const response = answer instanceof Response ? answer : new Response(answer as BodyInit)
  if (!response.ok) throw new DiagnosticError(HAMUR_E6118, { page: job.page, status: response.status })
  const type = response.headers.get("content-type")
  const bytes = new Uint8Array(await response.arrayBuffer())
  if ((type !== null && !/^image\/png\s*(?:;|$)/i.test(type)) || !isPng(bytes))
    throw new DiagnosticError(HAMUR_E6119, { page: job.page, type: type ?? "no content-type" })
  return bytes
}

/** Images of `env[binding]`, whose browser loads the template's URLs from the deployed site; without the binding, SVG, logged once. */
export function cloudflareRaster(
  binding: string,
  { max = MAX_RENDERS, timeout = LOAD_TIMEOUT, warn = (message: string) => useLogger().warn(message) } = {},
): RuntimeRaster {
  const limit = createLimit(max)
  let warned = false
  return async (job, request) => {
    const browser = browserBinding(request.env?.[binding])
    if (!browser) {
      if (!warned) warn(`[og-image] env.${binding} is not a Browser Rendering binding; run-time images are SVG`)
      warned = true
      return undefined
    }
    return limit(() =>
      withTimeout(
        quickScreenshot(browser, job, request.site ?? request.origin),
        timeout,
        loadTimeoutMessage(job.page, job.template, timeout),
      ),
    )
  }
}
