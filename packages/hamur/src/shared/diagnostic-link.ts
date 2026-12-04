import type { DiagnosticCode } from "./diagnostics.ts"

/** `hamur.docsURL` of the core's package.json, written out so client code imports neither package.json nor the table; a test keeps the two equal. */
export const DOCS_URL = "https://server.hamur.dev"

export function diagnosticURL(code: DiagnosticCode): string {
  return `${DOCS_URL}/errors/${code}`
}

/** `<code> <text>; see <url>`: the message of a coded error or warning. */
export function diagnostic(code: DiagnosticCode, text: string): string {
  return `${code} ${text}; see ${diagnosticURL(code)}`
}
