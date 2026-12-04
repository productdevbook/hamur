import { wasSet } from "../config/explicit.ts"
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
  return `site.env is ${JSON.stringify(site.env)} (from --mode), so every page is noindex unless HAMUR_SITE_ENV changes it at run time; set site.env: "production" or HAMUR_SITE_ENV=production for a production deploy`
}
