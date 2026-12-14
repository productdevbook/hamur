import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2174 } from "../../shared/diagnostics/server/HAMUR_E2174.ts"

/** `env` of `cloudflare:workers`, imported at first use through a specifier the bundler leaves alone; `driver` names the storage driver in the error. */
export async function workersEnv(driver: string): Promise<Record<string, unknown>> {
  const specifier = "cloudflare:workers"
  try {
    return ((await import(specifier)) as { env: Record<string, unknown> }).env
  } catch {
    throw new DiagnosticError(HAMUR_E2174, { driver, missing: "cloudflare:workers" })
  }
}
