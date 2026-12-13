import { DiagnosticError } from "../shared/diagnostic-link.ts"
import type { DiagnosticText } from "../shared/diagnostics/row.ts"

/** Throws the adapter's `text` with `{name}` filled in as `<name>()`; an adapter calls it where its context lookup found no app. */
export function requireApp(name: string, text: DiagnosticText): never {
  throw new DiagnosticError(text, { name: `${name}()` })
}
