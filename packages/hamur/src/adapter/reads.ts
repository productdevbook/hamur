import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3081 } from "../shared/diagnostics/client/HAMUR_E3081.ts"

/** What `useData(reads)` of every adapter calls, `name` being the function as the adapter spells it. Nothing fills the declaration yet, so it always throws. */
export function dataOfReads(name: string): never {
  throw new DiagnosticError(HAMUR_E3081, { name })
}
