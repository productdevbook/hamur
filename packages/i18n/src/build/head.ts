import { diagnostic, useLogger } from "hamur/kit"
import type { I18nSetup } from "../types.ts"

/** The build's `site.url` or the variable that sets it at run time; without either the head writes no hreflang or canonical. */
export const SITE_URL_WARNING = "[hamur] site.url is not set; hreflang and canonical links are not written"

export const setupHead: I18nSetup = (options, hamur) => {
  if (!options.domains && hamur.options.site.url === undefined && !process.env.HAMUR_SITE_URL)
    useLogger("hamur").warn(diagnostic("HAMUR_W5833", SITE_URL_WARNING.replace(/^\[hamur\] /, "")))
}
