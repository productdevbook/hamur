import { existsSync } from "node:fs"
import type { Database } from "@hamur/db"
import type { HamurContext } from "hamur/kit"
import { dbCli } from "./build/db.ts"
import { siteMigrations, siteTarget } from "./build/site-databases.ts"
import { isolatedSites, markProblem, siteConnection, unusable } from "./server/databases.ts"
import { removalBegan } from "./server/grace.ts"
import type { ResolvedCmsOptions } from "./types.ts"

type DbCli = Pick<
  typeof import("@hamur/db/cli"),
  "commandDatabases" | "openedDatabases" | "migrate" | "migrationStatus"
>

/** Why a site failed: without its code and link when the error is one of ours. */
const reasonOf = (error: unknown) => {
  const { text } = Object(error) as { text?: unknown }
  return typeof text === "string" ? text : error instanceof Error ? error.message : String(error)
}

/**
 * The sites of `hamur cms migrate --all-tenants`: brings the database of every site that has one of its own to the last migration, one
 * after the other, with a line for each. One that fails stops no other; the exit code is then 1. A signup that was cut short is left to
 * `cms:due`, and a site whose removal began to `cms:purge`.
 */
export async function migrateSites(
  options: ResolvedCmsOptions,
  hamur: HamurContext,
  out: (line: string) => void,
): Promise<number> {
  const target = await siteTarget(options, hamur)
  const { commandDatabases, openedDatabases, migrate, migrationStatus } = (await import(dbCli(hamur))) as DbCli
  const databases = commandDatabases(hamur)!
  const opened = openedDatabases(hamur)

  async function migrateSite(id: string, files: Awaited<ReturnType<typeof siteMigrations>>): Promise<number> {
    const connection = siteConnection(target, id)
    const site = connection.connector === "bun-sql" ? connection : { ...connection, connector: "bun-sqlite" as const }
    if (site.connector === "bun-sqlite" && !existsSync(site.path))
      throw unusable(
        id,
        `${site.path} is not there; run the command in the directory the server runs in, or restore the file from a backup`,
      )
    const own: Database = opened.open(`cms:site:${id}`, site)
    try {
      const problem = await markProblem(own, id)
      if (problem !== undefined) throw unusable(id, problem)
      const states = await migrationStatus(own, files)
      if (states.filter(({ state }) => state === "pending").length === files.length)
        throw unusable(id, "it has no tables; restore it from a backup")
      return (await migrate(own, files)).length
    } finally {
      await own.close()
    }
  }

  const failed: string[] = []
  let done = 0
  try {
    const files = target ? await siteMigrations(target, hamur) : []
    const shared = databases.use(options.connection)
    for (let after: string | undefined = ""; after !== undefined;) {
      const page = await isolatedSites(shared, after)
      for (const { id, deleted_at } of page) {
        if (deleted_at !== null && removalBegan(deleted_at)) continue
        const name = `site ${JSON.stringify(id)}`
        try {
          const applied = await migrateSite(id, files)
          out(`${name}: ${applied ? `applied ${applied} ${applied === 1 ? "migration" : "migrations"}` : "up to date"}`)
          done++
        } catch (error) {
          out(`${name}: failed: ${reasonOf(error)}`)
          failed.push(id)
        }
      }
      after = page.at(-1)?.id
    }
  } finally {
    await opened.close()
    await databases.close()
  }
  const sites = `${done} ${done === 1 ? "site is" : "sites are"} at the last migration`
  out(failed.length ? `${sites}, ${failed.length} failed: ${failed.join(", ")}` : sites)
  return failed.length ? 1 : 0
}
