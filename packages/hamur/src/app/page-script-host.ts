import { payloadId } from "../shared/app-id.ts"
import { cspNonce } from "../shared/csp.ts"
import { HEAD_MARK, PAGE_SCRIPT } from "../shared/page-script.ts"
import type { PageScriptHost } from "./page-scripts.ts"
import { trustedAttribute } from "./trusted.ts"

export const pageScriptHost: PageScriptHost = {
  attribute: PAGE_SCRIPT,
  headMark: HEAD_MARK,
  payloadId,
  cspNonce,
  trustedAttribute,
}
