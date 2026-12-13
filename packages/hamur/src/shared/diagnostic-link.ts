import type { DiagnosticCode } from "./diagnostics/index.ts"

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

/** `<code> <text>; see <url>`: the message of a coded error or warning; a production client leaves the link out. */
export function diagnostic(code: DiagnosticCode, text: string): string {
  return import.meta.client && !import.meta.dev ? `${code} ${text}` : `${code} ${text}; see ${diagnosticURL(code)}`
}

/**
 * An error the app's config, files or code can cause; its message is `[<at>: ]<code> <text>; see <url>`. A production
 * client holds no docs URL, so there it is `[<at>: ]<code> <text>`.
 */
export class DiagnosticError extends Error {
  readonly code: DiagnosticCode
  readonly text: string
  readonly at?: string
  constructor(code: DiagnosticCode, text: string, options?: ErrorOptions & { at?: string }) {
    const { at, ...rest } = options ?? {}
    const line = import.meta.client && !import.meta.dev ? `${code} ${text}` : diagnostic(code, text)
    super(at ? `${at}: ${line}` : line, rest)
    this.code = code
    this.text = text
    if (at) this.at = at
  }
}
