import { ADAPTERS } from "./adapters.ts"
import { CORE } from "./core.ts"
import { MODULES } from "./modules.ts"
import type { DiagnosticRow } from "./row.ts"

export { DOCS_URL, DiagnosticError, diagnostic, diagnosticURL } from "../diagnostic-link.ts"
export type { DiagnosticRow } from "./row.ts"

export const DIAGNOSTICS = { ...CORE, ...ADAPTERS, ...MODULES } as const satisfies Record<string, DiagnosticRow>

export type DiagnosticCode = keyof typeof DIAGNOSTICS
