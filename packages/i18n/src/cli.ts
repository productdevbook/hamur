import type { HamurContext } from "hamur/kit"
import { extract } from "./build/extract.ts"
import { resolvedOptions } from "./module.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E5801 } from "./diagnostics/HAMUR_E5801.ts"

export interface I18nCommand {
  command: "extract"
  check?: boolean
  prune?: boolean
  out(line: string): void
}

/**
 * The body of `hamur i18n`, on a context `createContext` made with the dev config.
 * Resolves to the exit code; a failure rejects with the message the CLI prints.
 */
export async function runI18nCommand(args: I18nCommand, hamur: HamurContext): Promise<number> {
  const options = resolvedOptions.get(hamur)
  if (!options) throw new DiagnosticError(HAMUR_E5801, {})
  return extract(hamur, options, { check: args.check === true, prune: args.prune === true }, args.out)
}
