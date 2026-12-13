import type { AppContext } from "hamur/app"
import type { PwaStore } from "../client/store.ts"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E6206 } from "hamur/diagnostics/pwa/HAMUR_E6206"

export const NO_MODULE = HAMUR_E6206.message

export function pwaOf(app: AppContext): PwaStore {
  const store = (app as { pwa?: PwaStore }).pwa
  if (!store) throw new DiagnosticError(HAMUR_E6206, {})
  return store
}
