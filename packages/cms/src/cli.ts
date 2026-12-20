import { existsSync } from "node:fs"
import { join, relative } from "node:path"
import { DiagnosticError, type HamurContext } from "hamur/kit"
import { POLICIES_DIR } from "./build/admin.ts"
import { dbCli } from "./build/db.ts"
import { pullTypes } from "./build/types.ts"
import { exportSite, type ExportCommand } from "./export-command.ts"
import { importSite, type ImportCommand } from "./import-command.ts"
import { migrateSites } from "./migrate-sites.ts"
import { resolvedOptions } from "./module.ts"
import { HAMUR_E7114 } from "./diagnostics/HAMUR_E7114.ts"

export interface CmsCommand extends ExportCommand, ImportCommand {
  command: "init" | "migrate" | "pull" | "export" | "import"
  /** `migrate`: also the database of every site that has one of its own. */
  allTenants?: boolean
}

type RunDbCommand = (
  args: { command: "migrate"; connection: string; out(line: string): void },
  hamur: HamurContext,
) => Promise<number>

/** Copies the policies of the roles and their schema to the app's `server/policies/`, where they replace the module's; a file that is there stays. */
async function copyPolicies({ out }: CmsCommand, hamur: HamurContext): Promise<number> {
  const { rootDir, serverDir } = hamur.options
  const file = join(serverDir, "policies", "cms.cedar")
  const shown = relative(rootDir, file).replaceAll("\\", "/")
  if (existsSync(file)) out(`Kept ${shown}: it exists already`)
  else {
    await Bun.write(file, Bun.file(join(POLICIES_DIR, "cms.cedar")))
    out(`Created ${shown}`)
  }
  return 0
}

/**
 * The body of `hamur cms`, on a context `createContext` made with the dev config (or the production one for `--prod`).
 * Resolves to the exit code; a failure rejects with the message the CLI prints.
 */
export async function runCmsCommand(args: CmsCommand, hamur: HamurContext): Promise<number> {
  const options = resolvedOptions.get(hamur)
  if (!options) throw new DiagnosticError(HAMUR_E7114, {})
  if (args.command === "init") return copyPolicies(args, hamur)
  if (args.command === "pull") return pullTypes(options, hamur, args.out)
  if (args.command === "export") return exportSite(args, options.admin.path)
  if (args.command === "import") return importSite(args, options.admin.path)
  const { runDbCommand } = (await import(dbCli(hamur))) as { runDbCommand: RunDbCommand }
  const code = await runDbCommand({ command: args.command, connection: options.connection, out: args.out }, hamur)
  return code === 0 && args.allTenants ? migrateSites(options, hamur, args.out) : code
}
