import { join } from "node:path"
import { fileURLToPath } from "node:url"
import type { HamurContext } from "hamur/kit"
import type {} from "@hamur/db"
import { connectionOf } from "./db.ts"
import type { ResolvedCmsOptions } from "../types.ts"

/** The folder of the CMS's migrations, one folder per dialect. */
export const MIGRATIONS_DIR = fileURLToPath(new URL("../../migrations", import.meta.url))

/** Adds the migrations of the connection's dialect to the folders `@hamur/db` applies to `cms.connection`, and fails early for a connection `db` does not set. */
export function setupMigrations({ connection }: ResolvedCmsOptions, hamur: HamurContext): void {
  hamur.hooks.hook("modules:done", async () => void (await connectionOf(hamur, connection)))
  hamur.hooks.hook("db:migrations:dirs", async (dirs) => {
    dirs.push({
      connection,
      dir: join(MIGRATIONS_DIR, (await connectionOf(hamur, connection)).dialect),
      namespace: "cms",
    })
  })
}
