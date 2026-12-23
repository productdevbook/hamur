import type { EnvRef } from "hamur"
import { DiagnosticError, envValue } from "hamur/server/internal"
import type { SecretKey } from "../options.ts"
import { HAMUR_E7211 } from "../diagnostics/HAMUR_E7211.ts"

/** The value of the variable that `polar.<key>` names, or the error that says it is not set; `env` holds the variables of a process that is no server. */
export function secretValue(key: SecretKey, ref: EnvRef, env?: Readonly<Record<string, unknown>>): unknown {
  const name = ref["~env"]
  const value = env ? env[name] : envValue(name)
  if (value === undefined || value === null || value === "") throw new DiagnosticError(HAMUR_E7211, { key, name })
  return value
}
