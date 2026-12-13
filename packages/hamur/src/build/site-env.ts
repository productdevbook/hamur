import { wasSet } from "../config/explicit.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import type { ResolvedConfig } from "../config/types.ts"
import { resolveSite, type SiteConfig } from "../shared/site.ts"

/** The warning `hamur build` gives when `--mode` alone makes a site with a URL non-indexable, else `undefined`. */
export function modeNoindexWarning(
  options: ResolvedConfig,
  env: Record<string, string | undefined>,
): string | undefined {
  if (wasSet(options, "site.env") || wasSet(options, "site.indexable") || options.site.env !== options.mode)
    return undefined
  let site: SiteConfig
  try {
    site = resolveSite(options.site, env, options.preset)
  } catch {
    return undefined
  }
  if (site.indexable || site.url === undefined || site.env !== options.mode) return undefined
  return diagnostic("HAMUR_W1243", { env: JSON.stringify(site.env) })
}
