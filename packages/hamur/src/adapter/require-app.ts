import { DiagnosticError } from "../shared/diagnostic-link.ts"
import type { DiagnosticCode } from "../shared/diagnostics/index.ts"

/** Throws `<name>() must be called inside a Hamur app` with the adapter's own diagnostic `code`; an adapter calls it where its context lookup found no app. */
export function requireApp(name: string, code: DiagnosticCode): never {
  throw new DiagnosticError(code, `${name}() must be called inside a Hamur app`)
}
