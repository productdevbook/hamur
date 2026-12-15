import { diagnostic, useLogger } from "hamur/kit"
import type { I18nSetup } from "../types.ts"
import { HAMUR_W5833 } from "../diagnostics/HAMUR_W5833.ts"

export const setupHead: I18nSetup = (options, hamur) => {
  if (!options.domains && hamur.options.site.url === undefined && !process.env.HAMUR_SITE_URL)
    useLogger("hamur").warn(diagnostic(HAMUR_W5833, {}))
}
