import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3085 } from "../shared/diagnostics/client/HAMUR_E3085.ts"
import { BRAND, type Handler } from "./server-function.ts"

/** What an import of the handler a page names in `entries` becomes in the browser: every use of it throws. */
export function entriesStub(name: string, path: string): Handler<unknown, never> {
  const refuse = (): never => {
    throw new DiagnosticError(HAMUR_E3085, { name, path })
  }
  return Object.defineProperties(() => refuse(), {
    [BRAND]: { value: true },
    id: { get: refuse },
    url: { get: refuse },
  }) as unknown as Handler<unknown, never>
}
