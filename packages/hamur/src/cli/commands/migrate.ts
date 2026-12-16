import { lstat, realpath, stat } from "node:fs/promises"
import { join, relative } from "node:path"
import { astro } from "../migrate/astro.ts"
import {
  checkPlan,
  planApp,
  planDiff,
  REPORT,
  reportText,
  summaryLine,
  uncommitted,
  writeLine,
  writePlan,
  writeReport,
} from "../migrate/engine.ts"
import { planConfigs, writeConfigs } from "../migrate/config.ts"
import { next } from "../migrate/next.ts"
import { nuxt } from "../migrate/nuxt.ts"
import { qwikCity } from "../migrate/qwik-city.ts"
import { sveltekit } from "../migrate/sveltekit.ts"
import type { MigrationSource } from "../migrate/types.ts"
import type { Output } from "../output.ts"
import { unifiedDiff } from "../upgrade.ts"
import { CliError, defineCommand } from "../types.ts"
import { diagnostic } from "../../shared/diagnostics/index.ts"

const SOURCES: Record<string, MigrationSource> = { nuxt, next, sveltekit, astro, "qwik-city": qwikCity }

const names = [...Object.keys(SOURCES), "config"]
const listed = names.length === 1 ? names[0]! : `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}`

async function packagesOf(dir: string): Promise<Set<string>> {
  const manifest: unknown = await Bun.file(join(dir, "package.json"))
    .json()
    .catch(() => undefined)
  if (!manifest || typeof manifest !== "object") return new Set()
  const { dependencies, devDependencies } = manifest as Record<string, unknown>
  const names = new Set<string>()
  for (const list of [dependencies, devDependencies])
    if (typeof list === "object" && list !== null) for (const name of Object.keys(list)) names.add(name)
  return names
}

/** Its config file, or one of its packages in `dependencies` or `devDependencies`. */
async function recognised(dir: string, source: MigrationSource): Promise<boolean> {
  for (const name of source.config) if (await lstat(join(dir, name)).catch(() => undefined)) return true
  const names = await packagesOf(dir)
  return source.packages.some((name) => names.has(name))
}

async function migrateConfig(
  dir: string,
  mode: { write: boolean; dry: boolean; force: boolean },
  out: Output,
): Promise<number> {
  const real = await realpath(dir).catch(() => undefined)
  if (!real || !(await stat(real)).isDirectory()) throw new CliError("HAMUR_E0200", diagnostic("HAMUR_E0200", { dir }))
  const plan = await planConfigs(real)
  if (mode.write && !mode.dry && !mode.force && uncommitted(real))
    throw new CliError("HAMUR_E0205", diagnostic("HAMUR_E0205", { dir }))
  const writing = mode.write && !mode.dry
  if (!writing)
    for (const change of plan.changes)
      for (const line of unifiedDiff(relative(real, change.file), change.before ?? "", change.after)) out.line(line)
  const stale = writing ? await writeConfigs(plan) : []
  for (const item of plan.rows) {
    out.detail(`${item.file}:${item.line} ${item.reason}`)
    out.diagnostic({ severity: "warning", message: item.reason, file: item.file, line: item.line })
  }
  for (const file of stale) out.line(`${relative(real, file)} changed while hamur migrate ran; left as it was`)
  const created = plan.changes.filter((change) => change.before === undefined).length
  const rewrite = plan.changes.length - created
  const rewritten = rewrite - stale.length
  const line = `${writing ? "Rewrote" : "Would rewrite"} ${writing ? rewritten : rewrite} of ${plan.files} configs${created ? `, ${writing ? "created" : "create"} ${created}` : ""}${plan.rows.length ? `; ${plan.rows.length} to rewrite by hand` : ""}`
  out.detail(line)
  out.summary(line)
  return stale.length ? 1 : 0
}

export const migrate = defineCommand({
  name: "migrate",
  summary:
    "Report what an app of another framework uses and its Hamur equivalent, in hamur-migration.md, and rewrite it with --write",
  usage:
    "hamur migrate <from> [dir] [--write] [--dry-run] [--force] [--debug] | hamur migrate config [root] [--write] [--force] [--debug]",
  positional: "dir",
  positionals: 2,
  rootOf: (positionals) => positionals[1],
  options: {
    write: { type: "boolean" },
    "dry-run": { type: "boolean" },
    force: { type: "boolean" },
    debug: { type: "boolean" },
  },
  async run({ positionals, values, out }) {
    const [from, dir = "."] = positionals
    const write = values.write === true
    const dry = values["dry-run"] === true
    if (values.force === true && !write) throw new CliError("HAMUR_E0203", diagnostic("HAMUR_E0203", {}))
    if (from === undefined) throw new CliError("HAMUR_E0199", diagnostic("HAMUR_E0199", { given: "", sources: listed }))
    const source = Object.hasOwn(SOURCES, from) ? SOURCES[from]! : undefined
    if (from === "config") return migrateConfig(dir, { write, dry, force: values.force === true }, out)
    if (!source)
      throw new CliError(
        "HAMUR_E0199",
        diagnostic("HAMUR_E0199", { given: ` (got ${JSON.stringify(from)})`, sources: listed }),
      )
    const real = await realpath(dir).catch(() => undefined)
    if (!real || !(await stat(real)).isDirectory())
      throw new CliError("HAMUR_E0200", diagnostic("HAMUR_E0200", { dir }))
    if (source.older) {
      const names = await packagesOf(real)
      if (source.older.packages.some((name) => names.has(name)))
        throw new CliError("HAMUR_E0260", source.older.message(dir))
    }
    if (!(await recognised(real, source))) {
      if (source.missing) throw new CliError("HAMUR_E0201", source.missing(dir))
      const config = source.config[0]!.replace(/\.[^.]+$/, ".*")
      throw new CliError(
        "HAMUR_E0201",
        diagnostic("HAMUR_E0201", {
          dir,
          missing: `${config} and no ${JSON.stringify(source.packages[0])}`,
          article: /^[AEIOU]/.test(source.name) ? "an" : "a",
          name: source.name,
        }),
      )
    }
    const plan = await planApp(real, source)
    const { migration } = plan
    const manual = migration.uses.filter((use) => use.status === "manual").length
    const flagManual = (reportWritten: boolean) => {
      if (manual)
        out.diagnostic({
          severity: "warning",
          message: `${manual} of ${migration.uses.length} uses need a hand edit`,
          file: reportWritten ? REPORT : undefined,
        })
    }
    if (!write) {
      const report = reportText(source, migration)
      if (dry) {
        out.line(report.slice(0, -1))
        flagManual(false)
        return 0
      }
      await writeReport(real, report)
      out.line(summaryLine(source, migration))
      out.line(`Wrote ${REPORT}`)
      flagManual(true)
      return 0
    }
    await checkPlan(real, dir, plan)
    if (dry) {
      for (const line of planDiff(plan)) out.line(line)
      out.line(`would ${summaryLine(source, migration)}`)
      out.line(
        `would ${writeLine(plan)
          .replace(/^Rewrote/, "rewrite")
          .replace(", moved", ", move")
          .replace(", deleted", ", delete")}`,
      )
      flagManual(false)
      return 0
    }
    if (values.force !== true && uncommitted(real, REPORT))
      throw new CliError("HAMUR_E0205", diagnostic("HAMUR_E0205", { dir }))
    await writePlan(real, plan)
    await writeReport(real, reportText(source, migration, true))
    out.line(summaryLine(source, migration))
    out.line(`${writeLine(plan)} (${REPORT})`)
    flagManual(true)
    return 0
  },
})
