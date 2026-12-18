import { DiagnosticError, type HamurContext } from "hamur/kit"
import { dbCli } from "./build/db.ts"
import { pullTypes } from "./build/types.ts"
import { resolvedOptions } from "./module.ts"
import { HAMUR_E7114 } from "./diagnostics/HAMUR_E7114.ts"

export interface CmsCommand {
  command: "migrate" | "pull"
  out(line: string): void
}

type RunDbCommand = (
  args: { command: "migrate"; connection: string; out(line: string): void },
  hamur: HamurContext,
) => Promise<number>

/**
 * The body of `hamur cms`, on a context `createContext` made with the dev config (or the production one for `--prod`).
 * Resolves to the exit code; a failure rejects with the message the CLI prints.
 */
export async function runCmsCommand(args: CmsCommand, hamur: HamurContext): Promise<number> {
  const options = resolvedOptions.get(hamur)
  if (!options) throw new DiagnosticError(HAMUR_E7114, {})
  if (args.command === "pull") return pullTypes(options, hamur, args.out)
  const { runDbCommand } = (await import(dbCli(hamur))) as { runDbCommand: RunDbCommand }
  return runDbCommand({ command: args.command, connection: options.connection, out: args.out }, hamur)
}
