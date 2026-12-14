import { diagnostic as line } from "../diagnostic-link.ts"
import { ADAPTERS } from "./adapters.ts"
import { CORE } from "./core.ts"
import { MODULES } from "./modules.ts"
import { fill, join, type DiagnosticRow, type DiagnosticText, type DiagnosticValues } from "./row.ts"

export { DOCS_URL, DiagnosticError, diagnosticURL } from "../diagnostic-link.ts"
export type { DiagnosticRow, DiagnosticText, DiagnosticValues } from "./row.ts"

export const DIAGNOSTICS: typeof CORE & typeof ADAPTERS & typeof MODULES = /* @__PURE__ */ join(CORE, ADAPTERS, MODULES)

export type DiagnosticCode = keyof typeof DIAGNOSTICS

/** With values, the row's `message` filled in: the text of its error or warning. With a text, `<code> <text>; see <url>`. */
export function diagnostic<Text extends DiagnosticText>(text: Text, values: DiagnosticValues<Text>): string
export function diagnostic<Code extends DiagnosticCode>(
  code: Code,
  values: DiagnosticValues<(typeof DIAGNOSTICS)[Code]>,
): string
export function diagnostic(code: DiagnosticCode, text: string): string
export function diagnostic(
  code: DiagnosticCode | DiagnosticText,
  value: string | Readonly<Record<string, string | number>>,
): string {
  if (typeof code !== "string") return line(code, value as DiagnosticValues<DiagnosticText>)
  if (typeof value === "string") return line(code, value)
  const { message }: DiagnosticRow = DIAGNOSTICS[code]
  return fill(code, message, value)
}
