import { DiagnosticError, hasModule } from "hamur/kit"
import { HAMUR_E7113 } from "../diagnostics/HAMUR_E7113.ts"

const REQUIRED = ["content", "db", "auth", "blob"] as const

/** The build error of the first of `content()`, `db()`, `auth()` and `blob()` that is not in `use`. */
export function requireModules(): void {
  for (const name of REQUIRED) {
    if (!hasModule(`@hamur/${name}`)) throw new DiagnosticError(HAMUR_E7113, { name })
  }
}
