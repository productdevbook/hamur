import { ADAPTERS } from "./adapters.ts"
import { CORE } from "./core.ts"
import { MODULES } from "./modules.ts"
import { join } from "./row.ts"

export { DOCS_URL, DiagnosticError, diagnostic, diagnosticURL } from "../diagnostic-link.ts"
export type { DiagnosticRow } from "./row.ts"

export const DIAGNOSTICS: typeof CORE & typeof ADAPTERS & typeof MODULES = /* @__PURE__ */ join(CORE, ADAPTERS, MODULES)

export type DiagnosticCode = keyof typeof DIAGNOSTICS
