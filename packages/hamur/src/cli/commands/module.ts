import { join, resolve } from "node:path"
import { findConfigFile, loadConfig } from "../../config/load.ts"
import { importName } from "../../config/imports.ts"
import { jsxOf } from "../../build/source-scan.ts"
import { addModule } from "../config-edit.ts"
import { FIRST_PARTY_MODULES, findFirstPartyModule, moduleRange } from "../modules.ts"
import { dependencySpans, registryJson, registryURL, unifiedDiff } from "../upgrade.ts"
import { codedDiagnostic } from "../diagnostic.ts"
import { CliError, type Command } from "../types.ts"
import type { Output } from "../output.ts"
import { packageManager } from "./info.ts"

const PACKAGE_NAME = /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/
const ADD_VERB: Record<string, string> = { bun: "add", pnpm: "add", yarn: "add", npm: "install" }

export interface Target {
  name: string
  package: string
  range: string
  libraries?: string[]
}

export function resolveTarget(name: string): Target {
  const known = findFirstPartyModule(name)
  if (known) return { name, package: known.package, range: moduleRange(known.package), libraries: known.libraries }
  if (name.startsWith(".") || name.startsWith("/") || name.startsWith("~"))
    throw new CliError("HAMUR_E0122", "hamur module add takes a package name; list a local file in modules yourself")
  if (name.length > 214 || !PACKAGE_NAME.test(name))
    throw new CliError(
      "HAMUR_E0123",
      "Invalid package name " +
        JSON.stringify(name) +
        "; use a name as npm writes it, such as @acme/seo or some-module",
    )
  const first = FIRST_PARTY_MODULES.find((item) => item.package === name)
  return first
    ? { name, package: name, range: moduleRange(name), libraries: first.libraries }
    : { name, package: name, range: "latest" }
}

export function assertSupports(targets: Target[], framework: string): void {
  for (const target of targets) {
    if (target.libraries && !target.libraries.includes(framework))
      throw new CliError(
        "HAMUR_E0124",
        target.package + " supports " + target.libraries.join(", ") + "; this app uses " + framework,
      )
  }
}

const importLine = (specifier: string): string =>
  "import " + importName(specifier) + " from " + JSON.stringify(specifier)

/** `source` (a `hamur.config.ts`, or `undefined` without one) with each target in `modules`, and the lines that say what was done or must be done by hand. */
export function addToModules(
  source: string | undefined,
  targets: Target[],
  jsx: boolean,
): { next: string; lines: string[] } {
  let next = source ?? ""
  const lines: string[] = []
  for (const target of targets) {
    if (source === undefined) {
      lines.push("No hamur.config.ts; " + importLine(target.package) + " and list it in modules yourself")
      continue
    }
    let edited: string
    try {
      edited = addModule(next, target.package, jsx)
    } catch (error) {
      if (!(error instanceof CliError)) throw error
      lines.push(importLine(target.package).replace("import", "Import") + " and list it in modules in hamur.config.ts")
      continue
    }
    lines.push(
      edited === next ? target.package + " is already in modules" : "Added " + target.package + " to hamur.config.ts",
    )
    next = edited
  }
  return { next, lines }
}

/** `source` with `"<name>": "<range>"` added to `dependencies` in name order, the file's indentation kept. */
export function addDependencies(source: string, additions: Array<{ package: string; range: string }>): string {
  const listed = new Set(dependencySpans(source).map((span) => span.name))
  const missing = additions.filter((item) => !listed.has(item.package))
  if (!missing.length) return source
  const manifest = JSON.parse(source) as Record<string, unknown>
  const indent = /^\{\r?\n([ \t]+)"/.exec(source)?.[1] ?? "  "
  const current =
    typeof manifest.dependencies === "object" && manifest.dependencies !== null
      ? (manifest.dependencies as Record<string, string>)
      : {}
  const merged = { ...current, ...Object.fromEntries(missing.map((item) => [item.package, item.range])) }
  const sorted = Object.fromEntries(Object.entries(merged).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
  const next = { ...manifest, dependencies: sorted }
  return JSON.stringify(next, null, indent) + (source.endsWith("\n") ? "\n" : "")
}

async function add(
  names: string[],
  values: Record<string, string | boolean | undefined>,
  out: Output,
): Promise<number> {
  if (!names.length) throw new CliError("HAMUR_E0125", "hamur module add needs a module name")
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
  if (manifestSource === undefined) throw new CliError("HAMUR_E0126", "No package.json in " + root)
  let nextManifest: string
  try {
    nextManifest = addDependencies(manifestSource, targets)
  } catch (error) {
    throw new CliError(
      "HAMUR_E0127",
      manifestFile + " is not valid JSON: " + (error instanceof Error ? error.message : String(error)),
    )
  }

  const configFile = await findConfigFile(root)
  const source = configFile ? await Bun.file(configFile).text() : ""
  const { next, lines } = addToModules(configFile ? source : undefined, targets, configFile ? jsxOf(configFile) : false)

  if (values["dry-run"] === true) {
    if (configFile) for (const line of unifiedDiff("hamur.config.ts", source, next)) out.line(line)
    for (const line of unifiedDiff("package.json", manifestSource, nextManifest)) out.line(line)
    for (const line of lines) if (!line.startsWith("Added ")) out.line(line)
    return 0
  }

  if (values["no-install"] === true) {
    if (nextManifest !== manifestSource) await Bun.write(manifestFile, nextManifest)
  } else {
    const detected = (await packageManager(root)).split(" ")[0]!
    const manager = detected === "unknown" ? "bun" : detected
    const argv = [manager, ADD_VERB[manager] ?? "add", ...targets.map((target) => target.package)]
    const command = argv.join(" ")
    const bin = Bun.which(manager)
    if (!bin) throw new CliError("HAMUR_E0128", "Install failed: " + manager + " is not on PATH; run " + command)
    const child = Bun.spawn([bin, ...argv.slice(1)], {
      cwd: root,
      stdin: "inherit",
      stdout: out.childStdout,
      stderr: "inherit",
    })
    const code = await child.exited
    if (code !== 0) throw new CliError("HAMUR_E0129", "Install failed: " + command + " exited with " + code)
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
      version: moduleRange(item.package).replace(/^\^/, ""),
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
        moduleRange(item.package).replace(/^\^/, "") +
        "  " +
        item.description,
    )
  for (const item of registry ?? []) out.line(item.name + "  " + item.version + "  " + item.description)
  if (reason !== undefined) {
    const message = "npm search unavailable: " + reason
    out.diagnostic(codedDiagnostic("HAMUR_W0250", message, undefined, resolve(".")))
    out.detail(message)
  }
  return 0
}

export const moduleCommand: Command = {
  name: "module",
  summary: "Add a module to the app or search for one",
  usage: "hamur module add <name...> [--dry-run] [--no-install] [--debug] | hamur module search [query] [--debug]",
  positional: "name",
  positionals: 1000,
  subcommands: ["add", "search"],
  rootOf: () => undefined,
  options: {
    "dry-run": { type: "boolean" },
    "no-install": { type: "boolean" },
    debug: { type: "boolean" },
  },
  async run({ positionals, values, out }) {
    const [sub = "", ...rest] = positionals
    if (sub === "add") return add(rest, values, out)
    if (sub === "search") {
      if (values["dry-run"] === true || values["no-install"] === true)
        throw new CliError("HAMUR_E0131", "--dry-run and --no-install are for hamur module add")
      if (rest.length > 1) throw new CliError("HAMUR_E0068", "Unexpected argument: " + rest[1])
      return search(rest[0] ?? "", out)
    }
    throw new CliError("HAMUR_E0073", 'Unknown command "hamur module' + (sub ? " " + sub : "") + '"; use add or search')
  },
}
