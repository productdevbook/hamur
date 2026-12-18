import { resolve } from "node:path"
import {
  DiagnosticError,
  addTemplate,
  hasModule,
  servesTenants,
  type HamurContext,
  type VirtualModule,
} from "hamur/kit"
import type { ResolvedAuthOptions } from "../types.ts"
import { moduleEntry } from "./module-entry.ts"
import { HAMUR_E5108 } from "../diagnostics/HAMUR_E5108.ts"
import { HAMUR_E5125 } from "../diagnostics/HAMUR_E5125.ts"
import { HAMUR_E5136 } from "../diagnostics/HAMUR_E5136.ts"

const TABLE = {
  table: "access_tokens",
  columns: ["id", "user_id", "name", "token_hash", "scopes", "expires_at", "last_used_at", "created_at"],
}

type TableProblem = (hamur: HamurContext, options: typeof TABLE) => Promise<DiagnosticError | undefined>

/** The database and the user file the access tokens read, and the build check of their table. */
export function setupAccessTokens({ accessTokens }: ResolvedAuthOptions, hamur: HamurContext): void {
  let contents: (module: VirtualModule) => string = () => "export const accessTokens = undefined;\n"
  addTemplate({ filename: "auth/access-tokens", getContents: (_hamur, module) => contents(module) })
  if (!accessTokens) return
  let cli: string
  hamur.hooks.hook("modules:done", () => {
    if (!hasModule("@hamur/db")) throw new DiagnosticError(HAMUR_E5108, {})
    cli = moduleEntry(hamur, "db", "@hamur/db/cli")
    const { rootDir } = hamur.options
    let user: string
    try {
      user = Bun.resolveSync(resolve(rootDir, accessTokens.user), rootDir)
    } catch {
      throw new DiagnosticError(HAMUR_E5125, { user: JSON.stringify(accessTokens.user) })
    }
    const db = moduleEntry(hamur, "db", "@hamur/db/server")
    contents = (module) => `export const accessTokens = {
  loadDb: () => import(${JSON.stringify(module.importPath(db))}),
  loadUser: () => import(${JSON.stringify(module.importPath(user))}),
};
`
  })
  hamur.hooks.hook("build:before", async () => {
    const { tableProblem } = (await import(cli)) as { tableProblem: TableProblem }
    const problem = await tableProblem(hamur, TABLE)
    if (problem) throw problem
    if (servesTenants(hamur) && (await tableProblem(hamur, { ...TABLE, columns: ["tenant_id"] })))
      throw new DiagnosticError(HAMUR_E5136, {})
  })
}
