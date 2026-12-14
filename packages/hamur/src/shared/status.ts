import { DiagnosticError } from "./diagnostic-link.ts"
import { HAMUR_E2614 } from "./diagnostics/server/HAMUR_E2614.ts"
import { HAMUR_E2615 } from "./diagnostics/server/HAMUR_E2615.ts"

/** The response status and status text a write may set; both sides of `setResponseStatus` take them from here. */
export function checkedStatus(code: number, text?: string): { status: number; statusText: string | undefined } {
  if (!Number.isInteger(code) || code < 200 || code > 599) throw new DiagnosticError(HAMUR_E2614, { code })
  if (text !== undefined && /[\r\n\0]/.test(text)) throw new DiagnosticError(HAMUR_E2615, {})
  return { status: code, statusText: text }
}
