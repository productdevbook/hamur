import { useSiteConfig } from "../server/config.ts"
import { requestStore } from "../server/context.ts"
import { inputOf, eventInternals } from "../server/event.ts"
import { getRequestURL } from "../server/utils.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2115 } from "../shared/diagnostics/server/HAMUR_E2115.ts"
import { isPrerender } from "../shared/prerender.ts"

/** The base of a rewritten `new URL("<asset URL>", …)`; the asset URL starts with `/`, so only the origin matters. Bun, Node and workerd have no `location`, so `location` tells the sides apart. A prerender request's origin is a placeholder unless a public origin is set, so without one it takes `site.url` like code outside a request. */
export function __hamurAssetBase(): string {
  if (typeof location === "object") return location.href
  const event = requestStore()?.event
  if (event && (!isPrerender(inputOf(event)) || eventInternals(event).settings.origin)) return getRequestURL(event).href
  try {
    const { url } = useSiteConfig()
    if (url !== undefined) return `${url}/`
  } catch {}
  return "http://localhost/"
}

/** The asset URL of a template literal's value; `files` holds one entry per file of the glob. */
export function __hamurAssetPick(files: Readonly<Record<string, string>>, key: string): string {
  if (!Object.hasOwn(files, key)) throw new DiagnosticError(HAMUR_E2115, { key })
  return files[key]!
}
