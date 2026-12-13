import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3073 } from "../shared/diagnostics/client/HAMUR_E3073.ts"
const IDENT = /^(?:-?[A-Za-z_\P{ASCII}]|--[\w\P{ASCII}-])[\w\P{ASCII}-]*$/u
const RESERVED = new Set([
  "none",
  "auto",
  "default",
  "match-element",
  "inherit",
  "initial",
  "unset",
  "revert",
  "revert-layer",
])

/** `name` as a `view-transition-name`, or a `TypeError` when it is not a CSS `<custom-ident>` (no escapes, no reserved keyword). */
export function checkTransitionName(name: string): string {
  if (typeof name !== "string" || !IDENT.test(name) || RESERVED.has(name.toLowerCase())) {
    throw new DiagnosticError(HAMUR_E3073, {
      name: JSON.stringify(typeof name === "string" ? name : String(name)),
    })
  }
  return name
}
