import type { DiagnosticCode } from "./diagnostics/index.ts"
import { fill, type DiagnosticText, type DiagnosticValues } from "./diagnostics/row.ts"

declare global {
  interface ImportMeta {
    /** Set by the build's `define`; `undefined` where no build ran and in the dev client. */
    readonly client?: boolean
    readonly dev?: boolean
  }
}

/** `hamur.docsURL` of the core's package.json, written out so client code imports neither package.json nor the table; a test keeps the two equal. */
export const DOCS_URL = "https://server.hamur.dev"

// The production client test is written in place so the minifier folds it, and a chunk that imports these only from code the
// build dropped carries no docs URL.
export function diagnosticURL(code: DiagnosticCode): string {
  return `${import.meta.client && !import.meta.dev ? "" : DOCS_URL}/errors/${code}`
}

type Values = Readonly<Record<string, string | number>>

const codeOf = (first: DiagnosticCode | DiagnosticText): DiagnosticCode =>
  (typeof first === "string" ? first : first.code) as DiagnosticCode

const textOf = (first: DiagnosticCode | DiagnosticText, second: string | Values): string =>
  typeof first === "string" ? (second as string) : fill(first.code, first.message, second as Values)

/**
 * `<code> <text>; see <url>`: the message of a coded error or warning, its text the constant's message filled in with
 * `values`, or the text given; a production client leaves the link out.
 */
export function diagnostic<Text extends DiagnosticText>(text: Text, values: DiagnosticValues<Text>): string
export function diagnostic(code: DiagnosticCode, text: string): string
export function diagnostic(first: DiagnosticCode | DiagnosticText, second: string | Values): string {
  const code = codeOf(first)
  const text = textOf(first, second)
  return import.meta.client && !import.meta.dev ? `${code} ${text}` : `${code} ${text}; see ${diagnosticURL(code)}`
}

/**
 * An error the app's config, files or code can cause; its message is `[<at>: ]<code> <text>; see <url>`. A production
 * client holds no docs URL, so there it is `[<at>: ]<code> <text>`.
 */
export class DiagnosticError<Text extends DiagnosticText = DiagnosticText> extends Error {
  readonly code: DiagnosticCode
  readonly text: string
  readonly at?: string
  constructor(text: Text, values: DiagnosticValues<Text>, options?: ErrorOptions & { at?: string })
  constructor(code: DiagnosticCode, text: string, options?: ErrorOptions & { at?: string })
  constructor(first: DiagnosticCode | Text, second: string | Values, options?: ErrorOptions & { at?: string }) {
    const { at, ...rest } = options ?? {}
    const code = codeOf(first)
    const text = textOf(first, second)
    const line = import.meta.client && !import.meta.dev ? `${code} ${text}` : diagnostic(code, text)
    super(at ? `${at}: ${line}` : line, rest)
    this.code = code
    this.text = text
    if (at) this.at = at
  }
}
