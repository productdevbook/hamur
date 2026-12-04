import { diagnosticURL, type DiagnosticCode } from "hamur/adapter"

// A script setup's imports are returned to its template, so the import stays out of the SFC for a production build to drop it.
export const codeURL =
  (import.meta as { dev?: boolean }).dev === true
    ? (code: string): string => diagnosticURL(code as DiagnosticCode)
    : undefined
