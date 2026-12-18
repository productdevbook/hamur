import { realpath } from "node:fs/promises"
import { dirname, join, sep } from "node:path"
import { fileURLToPath } from "node:url"
import { DiagnosticError, type HamurContext } from "hamur/kit"
import type { AppSqlTable } from "@hamur/db/cli"
import { dbCli } from "./db.ts"
import { HAMUR_E7115 } from "../diagnostics/HAMUR_E7115.ts"

const CMS_ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..")

/** The first table of `found` that starts with `cms_` and is not named by a file of `@hamur/cms` itself. */
export async function appCmsTable(found: readonly AppSqlTable[], root = CMS_ROOT): Promise<AppSqlTable | undefined> {
  const own = await realpath(root).catch(() => root)
  for (const entry of found) {
    if (!entry.table.toLowerCase().startsWith("cms_")) continue
    const path = await realpath(entry.path).catch(() => entry.path)
    if (path.startsWith(own + sep)) continue
    return entry
  }
  return undefined
}

/** The build error of SQL under a server folder that names a table the CMS owns. */
export async function checkAppSql(hamur: HamurContext): Promise<void> {
  const { readAppSqlTables } = (await import(dbCli(hamur))) as {
    readAppSqlTables: (hamur: HamurContext) => Promise<AppSqlTable[]>
  }
  const entry = await appCmsTable(await readAppSqlTables(hamur))
  if (entry) throw new DiagnosticError(HAMUR_E7115, { file: entry.file, table: entry.table })
}
