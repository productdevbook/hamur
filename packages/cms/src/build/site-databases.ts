import { join } from "node:path"
import { addTemplate, createResolver, DiagnosticError, runsOn, runtimeName, type HamurContext } from "hamur/kit"
import { HAMUR_E7140 } from "../diagnostics/HAMUR_E7140.ts"
import { HAMUR_E7141 } from "../diagnostics/HAMUR_E7141.ts"
import { HAMUR_E7142 } from "../diagnostics/HAMUR_E7142.ts"
import type { Migration } from "@hamur/db/server"
import type { SiteTarget } from "../server/databases.ts"
import type { ResolvedCmsOptions } from "../types.ts"
import { connectionOf, dbCli } from "./db.ts"
import { MIGRATIONS_DIR } from "./migrations.ts"

/** The option that gives sites a database of their own, `undefined` when none does. */
function isolatedBy({ tenancy, plans }: ResolvedCmsOptions): string | undefined {
  if (tenancy === false) return undefined
  if (tenancy.isolation === "database") return "cms.tenancy.isolation"
  const plan = Object.keys(plans).find((name) => plans[name]!.isolation === "database")
  return plan === undefined ? undefined : `cms.plans.${plan}.isolation`
}

/** The presets whose server keeps files and opens a database by name. */
const opensSites = (preset: string) => runsOn(["bun", "node"], preset)

/** Where the databases of the sites are: schemas beside a Postgres `cms.connection` on Bun, else SQLite files in `cms.tenancy.dataDir`. */
export async function siteTarget(options: ResolvedCmsOptions, hamur: HamurContext): Promise<SiteTarget | undefined> {
  const { tenancy, connection: name } = options
  const { preset, dev } = hamur.options
  if (tenancy === false || !opensSites(preset)) return undefined
  const isBun = dev || runtimeName(preset) === "bun"
  const { connector, dialect, url } = await connectionOf(hamur, name)
  if (isBun && connector === "bun-sql" && dialect === "postgres") {
    if (url !== undefined) return { kind: "schema", url }
    const subject = isolatedBy(options)
    if (subject !== undefined) throw new DiagnosticError(HAMUR_E7142, { subject, name })
    return undefined
  }
  return { kind: "file", connector: isBun ? "bun-sqlite" : "node-sqlite", dir: tenancy.dataDir }
}

/** The CMS's migrations in the dialect of `target`. */
export async function siteMigrations({ kind }: SiteTarget, hamur: HamurContext): Promise<Migration[]> {
  const { readMigrations } = (await import(dbCli(hamur))) as Pick<typeof import("@hamur/db/cli"), "readMigrations">
  return readMigrations(join(MIGRATIONS_DIR, kind === "schema" ? "postgres" : "sqlite"), "cms")
}

/** `#hamur/cms/databases`, what opens the databases of the sites; the build error of a preset that cannot when the config asks for them. */
export function setupSiteDatabases(options: ResolvedCmsOptions, hamur: HamurContext): void {
  const subject = isolatedBy(options)
  const { preset } = hamur.options
  if (subject !== undefined && !opensSites(preset))
    throw runtimeName(preset) === "cloudflare"
      ? new DiagnosticError(HAMUR_E7140, { subject })
      : new DiagnosticError(HAMUR_E7141, { subject, preset })
  // read while the modules are set up, when the app's own `@hamur/db` is found also where a layer installs it
  let reading: Promise<{ target: SiteTarget | undefined; migrations: Migration[] }> | undefined
  const read = async () => {
    const target = await siteTarget(options, hamur)
    return { target, migrations: target ? await siteMigrations(target, hamur) : [] }
  }
  const found = () => (reading ??= read())
  hamur.hooks.hook("modules:done", async () => void (await found()))
  addTemplate({
    filename: "cms/databases",
    server: true,
    getContents: async (_hamur, module) => {
      const { target } = await found()
      const files = module.importPath(createResolver(import.meta.url).resolve("../site-file.ts"))
      return [
        target ? 'export { apply } from "#hamur/db/migrations";' : "export const apply = false;",
        `export const isolated = ${subject !== undefined};`,
        `export const target = ${JSON.stringify(target)};`,
        `export const loadMigrations = ${target ? '() => import("#hamur/cms/site-migrations")' : "undefined"};`,
        `export const loadFiles = ${target?.kind === "file" ? `() => import(${JSON.stringify(files)})` : "undefined"};`,
        "",
      ].join("\n")
    },
  })
  addTemplate({
    filename: "cms/site-migrations",
    server: true,
    getContents: async () => {
      const { migrations } = await found()
      return `export const migrations = ${JSON.stringify(migrations)};\n`
    },
  })
}
