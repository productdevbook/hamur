import { diagnostic as line } from "../diagnostic-link.ts"
import { DIAGNOSTICS as build } from "./build.ts"
import { DIAGNOSTICS as client } from "./client.ts"
import { DIAGNOSTICS as config } from "./config.ts"
import { fill, join, type DiagnosticRow, type DiagnosticText, type DiagnosticValues } from "./row.ts"
import { DIAGNOSTICS as server } from "./server.ts"

export { DOCS_URL, DiagnosticError, diagnosticURL } from "../diagnostic-link.ts"
export type { DiagnosticRow, DiagnosticText, DiagnosticValues } from "./row.ts"

/** The rows of `hamur`'s own codes; a package's are in its `@hamur/<dir>/diagnostics`. */
export const DIAGNOSTICS = /* @__PURE__ */ join(config, build, server, client)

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
