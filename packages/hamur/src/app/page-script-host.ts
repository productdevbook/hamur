import { cspNonce } from "../shared/csp.ts"
import { PAGE_SCRIPT } from "../shared/page-script.ts"
import type { PageScriptHost } from "./page-scripts.ts"
import { trustedAttribute } from "./trusted.ts"

export const pageScriptHost: PageScriptHost = {
  attribute: PAGE_SCRIPT,
  cspNonce,
  trustedAttribute,
}
