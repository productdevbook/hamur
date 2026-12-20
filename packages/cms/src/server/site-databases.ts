/// <reference path="../env.d.ts" />
import { apply, isolated, loadFiles, loadMigrations, target } from "#hamur/cms/databases"
import { connection } from "#hamur/cms/publish"
import { migrate, migrationStatus, openDatabase, useDatabase } from "@hamur/db/server"
import { useLogger } from "hamur/server"
import { createSiteDatabases } from "./databases.ts"

/** The databases of the app's sites. */
export const siteDatabases = createSiteDatabases({
  shared: () => useDatabase(connection),
  open: openDatabase,
  target,
  isolated,
  migrations: async () => (await loadMigrations!()).migrations,
  apply,
  migrate,
  migrationStatus,
  fileExists: async (path) => (await loadFiles!()).fileExists(path),
  removeFile: async (path) => (await loadFiles!()).removeFile(path),
  log: () => useLogger().child({ name: "cms" }),
})

/** The database of the rows of `tenant`; the one of `cms.connection` without it. */
export const database = (tenant?: string) => siteDatabases.of(tenant)
