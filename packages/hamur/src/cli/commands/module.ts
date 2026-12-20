import { dirname, join, resolve } from "node:path"
import { findConfigFile, loadConfig } from "../../config/load.ts"
import { importName } from "../../config/imports.ts"
import { jsxOf } from "../../build/source-scan.ts"
import { addModule } from "../config-edit.ts"
import { FIRST_PARTY_MODULES, findFirstPartyModule, moduleRange, type FirstPartyModule } from "../modules.ts"
import { dependencySpans, registryJson, registryURL, unifiedDiff } from "../upgrade.ts"
import { codedDiagnostic } from "../diagnostic.ts"
import { replacementOf } from "../migrate/modules.ts"
import { CliError, defineCommand, type OptionValues } from "../types.ts"
import type { Output } from "../output.ts"
import { packageManager } from "./info.ts"
import { diagnostic } from "../../shared/diagnostics/index.ts"
import { isPlainObject } from "../../shared/merge.ts"

const PACKAGE_NAME = /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/
const ADD_VERB: Record<string, string> = { bun: "add", pnpm: "add", yarn: "add", npm: "install" }

export interface Target {
  name: string
  package: string
  range: string
  libraries?: string[]
  kind: "module" | "package"
  dev: boolean
  usage?: string
  options?: string
  files?: Record<string, string>
  firstParty: boolean
}

const firstPartyTarget = (name: string, item: FirstPartyModule): Target => ({
  name,
  package: item.package,
  range: moduleRange(item.package),
  libraries: item.libraries,
  kind: item.kind,
  dev: item.dev === true,
  usage: item.usage,
  options: item.options,
  files: item.files,
  firstParty: true,
})

export function resolveTarget(name: string): Target {
  const known = findFirstPartyModule(name)
  if (known) return firstPartyTarget(name, known)
  if (name.startsWith(".") || name.startsWith("/") || name.startsWith("~"))
    throw new CliError("HAMUR_E0122", diagnostic("HAMUR_E0122", {}))
  if (name.length > 214 || !PACKAGE_NAME.test(name))
    throw new CliError("HAMUR_E0123", diagnostic("HAMUR_E0123", { name: JSON.stringify(name) }))
  const first = FIRST_PARTY_MODULES.find((item) => item.package === name)
  return first
    ? firstPartyTarget(name, first)
    : { name, package: name, range: "latest", kind: "module", dev: false, firstParty: false }
}

export function assertSupports(targets: Target[], framework: string): void {
  for (const target of targets) {
    if (target.libraries && !target.libraries.includes(framework))
      throw new CliError(
        "HAMUR_E0124",
        diagnostic("HAMUR_E0124", { package: target.package, libraries: target.libraries.join(", "), framework }),
      )
  }
}

const callOf = (target: Target): string => `${importName(target.package)}(${target.options ?? ""})`

const importLine = (specifier: string): string =>
  "import " + importName(specifier) + " from " + JSON.stringify(specifier)

/** `source` (a `hamur.config.ts`, or `undefined` without one) with each target imported and called in `use`, and the lines that say what was done or must be done by hand. */
export function addToModules(
  source: string | undefined,
  targets: Target[],
  jsx: boolean,
): { next: string; lines: string[] } {
  let next = source ?? ""
  const lines: string[] = []
  for (const target of targets) {
    if (target.kind === "package") {
      lines.push(target.package + " is not a module, so hamur.config.ts is unchanged. " + target.usage!)
      continue
    }
    if (source === undefined) {
      lines.push("No hamur.config.ts; add " + callOf(target) + " to use yourself")
      continue
    }
    let edited: string
    try {
      edited = addModule(next, target.package, jsx, undefined, target.options)
    } catch (error) {
      if (!(error instanceof CliError)) throw error
      lines.push("Add " + callOf(target) + " to use in hamur.config.ts, with " + importLine(target.package))
      continue
    }
    lines.push(
      edited === next ? target.package + " is already in use" : "Added " + target.package + " to hamur.config.ts",
    )
    next = edited
  }
  return { next, lines }
}

/** `source` with `"<name>": "<range>"` added to `dependencies` in name order, the file's indentation kept. */
export function addDependencies(
  source: string,
  additions: Array<{ package: string; range: string; dev?: boolean }>,
): string {
  const listed = new Set(dependencySpans(source).map((span) => span.name))
  const missing = additions.filter((item) => !listed.has(item.package))
  if (!missing.length) return source
  const manifest = JSON.parse(source) as Record<string, unknown>
  const indent = /^\{\r?\n([ \t]+)"/.exec(source)?.[1] ?? "  "
  const next: Record<string, unknown> = { ...manifest }
  for (const section of ["dependencies", "devDependencies"] as const) {
    const added = missing.filter((item) => (item.dev === true) === (section === "devDependencies"))
    if (!added.length) continue
    const current =
      typeof manifest[section] === "object" && manifest[section] !== null
        ? (manifest[section] as Record<string, string>)
        : {}
    const merged = { ...current, ...Object.fromEntries(added.map((item) => [item.package, item.range])) }
    next[section] = Object.fromEntries(Object.entries(merged).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
  }
  return JSON.stringify(next, null, indent) + (source.endsWith("\n") ? "\n" : "")
}

async function installed(root: string, name: string): Promise<boolean> {
  for (let dir = root; ; dir = dirname(dir)) {
    if (await Bun.file(join(dir, "node_modules", name, "package.json")).exists()) return true
    if (dirname(dir) === dir) return false
  }
}

/** True when `name` is installed for `root` and has no default export to list in `use`; a package that is not installed or does not load is not judged. */
async function lacksDefaultExport(root: string, name: string): Promise<boolean> {
  if (!(await installed(root, name))) return false
  let entry: string
  try {
    entry = Bun.resolveSync(name, root)
  } catch {
    return true
  }
  try {
    return !("default" in ((await import(entry)) as object))
  } catch {
    return false
  }
}

async function assertModules(root: string, targets: Target[], installedNow: boolean): Promise<void> {
  for (const target of targets) {
    if (target.kind !== "module" || target.firstParty || !(await lacksDefaultExport(root, target.package))) continue
    throw new CliError(
      "HAMUR_E0258",
      diagnostic("HAMUR_E0258", {
        package: target.package,
        removal: installedNow ? "; it is installed, remove it with your package manager if you do not need it" : "",
      }),
    )
  }
}

const moduleOptions = {
  "dry-run": { type: "boolean" },
  "no-install": { type: "boolean" },
  debug: { type: "boolean" },
} as const

async function add(names: string[], values: OptionValues<typeof moduleOptions>, out: Output): Promise<number> {
  if (!names.length) throw new CliError("HAMUR_E0125", diagnostic("HAMUR_E0125", {}))
  const targets: Target[] = []
  for (const name of names) {
    const target = resolveTarget(name)
    if (!targets.some((item) => item.package === target.package)) targets.push(target)
  }
  const root = resolve(".")
  const config = await loadConfig({ rootDir: root })
  assertSupports(targets, config.framework)

  const manifestFile = join(root, "package.json")
  const manifestSource = await Bun.file(manifestFile)
    .text()
    .catch(() => undefined)
  if (manifestSource === undefined) throw new CliError("HAMUR_E0126", diagnostic("HAMUR_E0126", { root }))
  let nextManifest: string
  try {
    nextManifest = addDependencies(manifestSource, targets)
  } catch (error) {
    throw new CliError(
      "HAMUR_E0127",
      diagnostic("HAMUR_E0127", {
        file: manifestFile,
        error: error instanceof Error ? error.message : String(error),
      }),
    )
  }

  const configFile = await findConfigFile(root)
  const source = configFile ? await Bun.file(configFile).text() : ""
  const { next, lines } = addToModules(configFile ? source : undefined, targets, configFile ? jsxOf(configFile) : false)

  if (values["dry-run"] === true) {
    await assertModules(root, targets, false)
    if (configFile) for (const line of unifiedDiff("hamur.config.ts", source, next)) out.line(line)
    for (const line of unifiedDiff("package.json", manifestSource, nextManifest)) out.line(line)
    for (const line of lines) if (!line.startsWith("Added ")) out.line(line)
    return 0
  }

  if (values["no-install"] === true) {
    await assertModules(root, targets, false)
    if (nextManifest !== manifestSource) await Bun.write(manifestFile, nextManifest)
  } else {
    const detected = (await packageManager(root)).split(" ")[0]!
    const manager = detected === "unknown" ? "bun" : detected
    const groups = [false, true].flatMap((dev) => {
      const group = targets.filter((target) => target.dev === dev)
      const own = group.filter((target) => target.firstParty)
      const others = group.filter((target) => !target.firstParty)
      // npm writes a range for a version it is given without -E; the others write that version. The names that can be wrong go first.
      return manager === "npm" && own.length && others.length ? [others, own] : [group]
    })
    for (const group of groups) {
      if (!group.length) continue
      const argv = [
        manager,
        ADD_VERB[manager] ?? "add",
        ...(group[0]!.dev ? ["-D"] : []),
        ...(group.every((target) => target.firstParty) ? ["-E"] : []),
        ...group.map((target) => (target.firstParty ? `${target.package}@${target.range}` : target.package)),
      ]
      const command = argv.join(" ")
      const bin = Bun.which(manager)
      if (!bin) throw new CliError("HAMUR_E0128", diagnostic("HAMUR_E0128", { manager, state: "", command }))
      const child = Bun.spawn([bin, ...argv.slice(1)], {
        cwd: root,
        stdin: "inherit",
        stdout: out.childStdout,
        stderr: "inherit",
      })
      const code = await child.exited
      if (code !== 0) throw new CliError("HAMUR_E0129", diagnostic("HAMUR_E0129", { command, code, then: "" }))
    }
    await assertModules(root, targets, true)
  }
  if (configFile && next !== source) await Bun.write(configFile, next)
  for (const line of lines) out.line(line)
  return 0
}

interface Found {
  name: string
  version: string
  description: string
}

function searchResult(doc: unknown): Found[] | undefined {
  if (typeof doc !== "object" || doc === null || !Array.isArray((doc as { objects?: unknown }).objects))
    return undefined
  const found: Found[] = []
  for (const object of (doc as { objects: unknown[] }).objects) {
    const entry = typeof object === "object" && object !== null ? (object as { package?: unknown }).package : undefined
    if (typeof entry !== "object" || entry === null) return undefined
    const { name, version, description } = entry as Record<string, unknown>
    if (
      typeof name !== "string" ||
      typeof version !== "string" ||
      (description !== undefined && typeof description !== "string")
    )
      return undefined
    found.push({ name, version, description: description ?? "" })
  }
  return found
}

async function search(query: string, out: Output): Promise<number> {
  const needle = query.toLowerCase()
  const firstParty = FIRST_PARTY_MODULES.filter((item) =>
    [item.name, item.package, item.description].some((text) => text.toLowerCase().includes(needle)),
  )

  let registry: Found[] | null = null
  let reason: string | undefined
  const base = registryURL()
  try {
    const text = "keywords:hamur-module" + (query ? "+" + encodeURIComponent(query) : "")
    const doc = await registryJson(base, "-/v1/search?text=" + text + "&size=20")
    const parsed = searchResult(doc)
    if (parsed) registry = parsed.filter((item) => !FIRST_PARTY_MODULES.some((first) => first.package === item.name))
    else reason = "unexpected answer"
  } catch (error) {
    reason = error instanceof Error ? error.message : String(error)
  }

  out.result({
    firstParty: firstParty.map((item) => ({
      name: item.name,
      package: item.package,
      version: moduleRange(item.package),
      description: item.description,
    })),
    registry,
  })
  const found = firstParty.length + (registry?.length ?? 0)
  out.summary(`${found} module${found === 1 ? "" : "s"}`)
  const width = Math.max(0, ...firstParty.map((item) => item.name.length))
  const packageWidth = Math.max(0, ...firstParty.map((item) => item.package.length))
  for (const item of firstParty)
    out.line(
      item.name.padEnd(width) +
        "  " +
        item.package.padEnd(packageWidth) +
        "  " +
        moduleRange(item.package) +
        "  " +
        item.description,
    )
  for (const item of registry ?? []) out.line(item.name + "  " + item.version + "  " + item.description)
  if (reason !== undefined) {
    const message = diagnostic("HAMUR_W0250", { reason })
    out.diagnostic(codedDiagnostic("HAMUR_W0250", message, undefined, resolve(".")))
    out.detail(message)
  }
  return 0
}

interface Replacement {
  package: string
  version: string
  field: "dependencies" | "devDependencies"
  module: string
  page: string
  installed: boolean
  note: string
}

async function replaces(out: Output): Promise<number> {
  const root = resolve(".")
  const file = join(root, "package.json")
  const source = await Bun.file(file)
    .text()
    .catch(() => undefined)
  if (source === undefined) throw new CliError("HAMUR_E0270", diagnostic("HAMUR_E0270", { root }))
  let parsed: unknown
  try {
    parsed = JSON.parse(source)
  } catch (error) {
    throw new CliError(
      "HAMUR_E0127",
      diagnostic("HAMUR_E0127", { file, error: error instanceof Error ? error.message : String(error) }),
    )
  }
  if (!isPlainObject(parsed))
    throw new CliError("HAMUR_E0127", diagnostic("HAMUR_E0127", { file, error: "the top level is not an object" }))
  const manifest: Record<string, unknown> = parsed
  const sections = (["dependencies", "devDependencies"] as const).map((field) => {
    const value = manifest[field]
    return { field, ranges: isPlainObject(value) ? value : {} }
  })
  const rows: Replacement[] = []
  for (const { field, ranges } of sections) {
    for (const name of Object.keys(ranges).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))) {
      const found = replacementOf(name)
      const first = found && findFirstPartyModule(found.module)
      if (!found || !first) continue
      rows.push({
        package: name,
        version: typeof ranges[name] === "string" ? (ranges[name] as string) : "",
        field,
        module: first.package,
        page: first.page,
        installed: sections.some((section) => first.package in section.ranges),
        note: found.note,
      })
    }
  }
  out.result({ replaces: rows })
  const widths = (pick: (row: Replacement) => string) => Math.max(0, ...rows.map((row) => pick(row).length))
  const packageWidth = widths((row) => row.package)
  const fieldWidth = widths((row) => row.field)
  const moduleWidth = widths((row) => row.module)
  for (const row of rows)
    out.line(
      row.package.padEnd(packageWidth) +
        "  " +
        row.field.padEnd(fieldWidth) +
        "  " +
        row.module.padEnd(moduleWidth) +
        "  " +
        row.page,
    )
  const summary =
    rows.length === 0
      ? "no package that a module replaces"
      : `${rows.length} package${rows.length === 1 ? "" : "s"} that a module replaces`
  out.detail(summary)
  out.summary(summary)
  return 0
}

export const moduleCommand = defineCommand({
  name: "module",
  summary: "Add a module to the app, search for one or list the packages a module replaces",
  usage:
    "hamur module add <name...> [--dry-run] [--no-install] [--debug] | hamur module search [query] [--debug] | hamur module replaces [--debug]",
  positional: "name",
  positionals: 1000,
  subcommands: ["add", "search", "replaces"],
  rootOf: () => undefined,
  options: moduleOptions,
  async run({ positionals, values, out }) {
    const [sub = "", ...rest] = positionals
    if (sub === "add") return add(rest, values, out)
    if (sub === "search" || sub === "replaces") {
      if (values["dry-run"] === true || values["no-install"] === true)
        throw new CliError("HAMUR_E0131", diagnostic("HAMUR_E0131", {}))
      const takes = sub === "search" ? 1 : 0
      if (rest.length > takes) throw new CliError("HAMUR_E0068", diagnostic("HAMUR_E0068", { argument: rest[takes]! }))
      return sub === "search" ? search(rest[0] ?? "", out) : replaces(out)
    }
    throw new CliError(
      "HAMUR_E0073",
      diagnostic("HAMUR_E0073", { group: "module", sub: sub ? " " + sub : "", commands: "add, search or replaces" }),
    )
  },
})
