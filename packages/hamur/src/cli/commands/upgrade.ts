import { realpath, rm, rmdir, stat } from "node:fs/promises"
import { basename, isAbsolute, join, relative, resolve, sep } from "node:path"
import pkg from "../../../package.json" with { type: "json" }
import {
  dependencySpans,
  installedAgents,
  isPackument,
  lowestVersion,
  overrideNotes,
  peerRaise,
  pickTarget,
  pickPackage,
  registryJson,
  registryURL,
  rewriteRanges,
  unifiedDiff,
  versionPeers,
  writeAtomically,
  type DependencySpan,
  type Packument,
} from "../upgrade.ts"
import { configFileOf, loadConfig } from "../../config/load.ts"
import { buildLogger } from "../../log/index.ts"
import { diagnostic } from "../../shared/diagnostics/index.ts"
import { compatibleRange, isFrameworkPackage } from "../../shared/packages.ts"
import { checkPlan, planDiff, planFixes, uncommitted, writePlan } from "../migrate/engine.ts"
import { fixes } from "../migrate/deprecations.ts"
import { planReads, withReads, type AppPlaces } from "../migrate/reads.ts"
import { pagesDirs } from "../../build/layers.ts"
import { runtimeName } from "../../presets/index.ts"
import { CliError, defineCommand, type CommandContext } from "../types.ts"
import { removeTree } from "./cleanup.ts"
import { liveDevLock } from "../../dev/lock.ts"
import { hasAgentsBlock } from "../agents.ts"
import { packageManager } from "./info.ts"

const firstParty = (name: string): boolean => isFrameworkPackage(name) || name === "create-hamur"

const ADAPTER = /^@hamur\/adapter-[a-z0-9-]+$/
const LIBRARY_SECTIONS = new Set(["dependencies", "devDependencies", "optionalDependencies"])

const ABBREVIATED = "application/vnd.npm.install-v1+json"

const lowestOf = (versions: string[]): string => versions.reduce((a, b) => (Bun.semver.order(a, b) <= 0 ? a : b))

const changelog = pkg.hamur.docsURL + "/changelog"

const counted = (count: number, word: string): string => `${count} ${word}${count === 1 ? "" : "s"}`
const posix = (path: string): string => path.split(sep).join("/")

/** The installed binary writes its own agent rules block; its line, or why `AGENTS.md` was left as it is. */
async function agentsStep(rootDir: string): Promise<string> {
  const argv = await installedAgents(rootDir)
  if (!argv) return "AGENTS.md left as it is: " + join(rootDir, "node_modules", ".bin", "hamur") + " not found"
  const child = Bun.spawn(argv, { cwd: rootDir, stdin: "ignore", stdout: "pipe", stderr: "pipe" })
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  if (code === 0) return stdout.trim()
  return "AGENTS.md left as it is: " + (stderr.trim().replace(/^error: /, "") || "hamur agents exited with " + code)
}

/** `hamur upgrade --fix`. */
const upgradeOptions = {
  to: { type: "string" },
  major: { type: "boolean" },
  "dry-run": { type: "boolean" },
  "no-install": { type: "boolean" },
  fix: { type: "boolean" },
  force: { type: "boolean" },
  debug: { type: "boolean" },
} as const

async function fix({ root, values, config: flags, out }: CommandContext<typeof upgradeOptions>): Promise<number> {
  if (values.to !== undefined || values.major === true || values["no-install"] === true) {
    throw new CliError("HAMUR_E0214", diagnostic("HAMUR_E0214", {}))
  }
  const given = resolve(root)
  if (!(await stat(given).catch(() => undefined))?.isDirectory())
    throw new CliError("HAMUR_E0016", diagnostic("HAMUR_E0016", { rootDir: given }))
  let rootDir = given
  let dirs = ["app", "server", "shared", "modules"].map((name) => join(given, name))
  let skipped = [".hamur", ".output"]
  let configFile: string | undefined
  let own = {
    srcDir: dirs[0]!,
    serverDir: dirs[1]!,
    pages: [join(given, "app/pages")],
    layouts: join(given, "app/layouts"),
  }
  let known: Pick<
    AppPlaces,
    "static" | "unread" | "scripts" | "hydrate" | "rules" | "based" | "caseSensitive" | "layers"
  > = {
    unread: true,
  }
  try {
    const config = await loadConfig({ rootDir: given, ...flags })
    rootDir = config.rootDir
    dirs = [config.srcDir, config.serverDir, join(rootDir, "shared"), join(rootDir, "modules")]
    skipped = [config.buildDir, config.outputDir, config.cacheDir]
    own = {
      srcDir: config.srcDir,
      serverDir: config.serverDir,
      pages: pagesDirs(config, config.srcDir),
      layouts: resolve(config.srcDir, config.dir.layouts),
    }
    known = {
      static: runtimeName(config.preset) === "static",
      scripts: config.app.scripts,
      hydrate: config.app.hydrate,
      rules: config.routeRules,
      based: config.app.baseURL !== "/" || config.experimental.runtimeBaseURL,
      caseSensitive: config.app.caseSensitive,
      layers: config.layers.map((layer) => layer.srcDir),
    }
    configFile = await configFileOf(given, flags.configFile).catch(() => undefined)
  } catch (error) {
    if (flags.configFile !== undefined || flags.set?.length) throw error
    buildLogger("hamur").warn(
      diagnostic(
        "HAMUR_W0215",
        diagnostic("HAMUR_W0215", { error: error instanceof Error ? error.message : String(error) }),
      ),
    )
  }
  const real = await realpath(rootDir).catch(() => undefined)
  if (!real) throw new CliError("HAMUR_E0016", diagnostic("HAMUR_E0016", { rootDir }))
  const inside = (path: string): string | undefined => {
    const found = relative(rootDir, path)
    return found === ".." || found.startsWith(".." + sep) || isAbsolute(found) ? undefined : posix(found)
  }
  const roots = [...new Set([...dirs, ...(configFile ? [configFile] : [])].flatMap((path) => inside(path) ?? []))]
  const skip = skipped.flatMap((path) => (basename(path).startsWith(".") ? [] : [basename(path)]))
  const fixed = await planFixes(real, roots, skip, fixes)
  const places: AppPlaces = {
    srcDir: inside(own.srcDir) ?? "app",
    serverDir: inside(own.serverDir) ?? "server",
    pagesDirs: own.pages.flatMap((path) => inside(path) ?? []),
    layoutsDir: inside(own.layouts) ?? "app/layouts",
    ...known,
    roots,
    skip,
  }
  const edited = new Map(fixed.changes.map(({ path, after }) => [path, after]))
  const plan = withReads(fixed, await planReads(real, places, edited))
  await checkPlan(real, root, plan)
  const dry = values["dry-run"] === true
  if (dry) for (const line of planDiff(plan)) out.line(line)
  else if (plan.changes.length) {
    if (values.force !== true && uncommitted(real))
      throw new CliError("HAMUR_E0205", diagnostic("HAMUR_E0205", { dir: root }))
    await writePlan(real, plan, "upgrade")
  }
  if (!plan.fixed.length && !plan.left.length) out.line("No deprecated API in use")
  for (const { id, uses, files } of plan.fixed)
    out.line(
      `${id}: ${dry ? "would rewrite " + counted(uses, "use") : counted(uses, "use") + " rewritten"} in ${counted(files, "file")}`,
    )
  for (const { path, line, id, reason } of plan.review)
    out.line(`  ${path}:${line} ${id}: ${dry ? "would be written" : "written"}, check it: ${reason}`)
  for (const { path, line, id, reason } of plan.left) out.line(`  ${path}:${line} ${id}: ${reason}`)
  return 0
}

/** What a run whose install failed had changed, so the next run does the steps it left. */
const UNFINISHED = ".hamur/upgrade.json"

async function unfinished(rootDir: string, target: string): Promise<string[] | undefined> {
  const left = (await Bun.file(join(rootDir, UNFINISHED))
    .json()
    .catch(() => undefined)) as { target?: unknown; changes?: unknown } | null | undefined
  if (left?.target !== target || !Array.isArray(left.changes)) return undefined
  return left.changes.filter((line) => typeof line === "string")
}

/** The steps after `package.json` is written: the install, `.hamur/`, `AGENTS.md` and the lines that say what changed. */
async function finish(
  { values, out }: CommandContext<typeof upgradeOptions>,
  rootDir: string,
  changes: string[],
  notes: string[],
): Promise<number> {
  const hamurDir = join(rootDir, ".hamur")
  const running = await liveDevLock(hamurDir)
  if (!running) {
    // Before the install, whose postinstall writes the types here; the mark of an unfinished run stays for the next one.
    const mark = await Bun.file(join(rootDir, UNFINISHED)).text()
    await removeTree(hamurDir)
    await Bun.write(join(rootDir, UNFINISHED), mark)
  }
  if (values["no-install"] !== true) {
    const detected = (await packageManager(rootDir)).split(" ")[0]!
    const manager = detected === "unknown" ? "bun" : detected
    const command = manager + " install"
    const bin = Bun.which(manager)
    if (!bin)
      throw new CliError(
        "HAMUR_E0128",
        diagnostic("HAMUR_E0128", { manager, state: "package.json was changed, ", command }),
      )
    const child = Bun.spawn([bin, "install"], {
      cwd: rootDir,
      stdin: "inherit",
      stdout: out.childStdout,
      stderr: "inherit",
    })
    const code = await child.exited
    if (code !== 0)
      throw new CliError(
        "HAMUR_E0129",
        diagnostic("HAMUR_E0129", { command, code, then: "; package.json was changed, run it again" }),
      )
  }
  if (running)
    out.line("Kept .hamur/: hamur dev runs there (pid " + running.pid + "); run hamur dev stop and hamur cleanup")
  await rm(join(rootDir, UNFINISHED), { force: true })
  // Only an empty one goes: the install wrote none of its own.
  await rmdir(hamurDir).catch(() => {})
  for (const line of changes) out.line(line)
  out.line(
    values["no-install"] === true
      ? "AGENTS.md not updated; run hamur agents after the install"
      : await agentsStep(rootDir),
  )
  for (const note of notes) out.line(note)
  out.line("Changelog " + changelog)
  out.line("Then run hamur upgrade --fix to rewrite uses of deprecated APIs")
  return 0
}

export const upgrade = defineCommand({
  usage:
    "hamur upgrade [root] [--to <version|latest|next>] [--major] [--dry-run] [--no-install] [--fix] [--force] [--debug]",
  positional: "root",
  loadsConfig: true,
  options: upgradeOptions,
  async run(context) {
    const { root, values, out } = context
    if (values.force === true && values.fix !== true) throw new CliError("HAMUR_E0216", diagnostic("HAMUR_E0216", {}))
    if (values.fix === true) return fix(context)
    const rootDir = resolve(root)
    if (!(await stat(rootDir).catch(() => undefined))?.isDirectory())
      throw new CliError("HAMUR_E0016", diagnostic("HAMUR_E0016", { rootDir }))
    const file = join(rootDir, "package.json")
    const source = await Bun.file(file)
      .text()
      .catch(() => undefined)
    if (source === undefined) throw new CliError("HAMUR_E0126", diagnostic("HAMUR_E0126", { root: rootDir }))
    let manifest: unknown
    let spans: DependencySpan[]
    try {
      manifest = JSON.parse(source)
      spans = dependencySpans(source)
    } catch (error) {
      throw new CliError(
        "HAMUR_E0127",
        diagnostic("HAMUR_E0127", { file, error: error instanceof Error ? error.message : String(error) }),
      )
    }
    const own = spans.filter((span) => firstParty(span.name) && span.section !== "peerDependencies")
    const kept = spans
      .filter((span) => firstParty(span.name) && span.section === "peerDependencies")
      .map((span) => "peerDependencies " + JSON.stringify(span.name) + " is left as it is; check it")
    if (!own.length) throw new CliError("HAMUR_E0133", diagnostic("HAMUR_E0133", { file }))
    const ranges = own.map((span) => ({ span, lowest: lowestVersion(span.range) }))
    const cores = ranges.filter(({ span }) => span.name === "hamur")
    if (!cores.length) throw new CliError("HAMUR_E0230", diagnostic("HAMUR_E0230", { file }))
    const readable = cores.flatMap(({ lowest }) => (lowest ? [lowest] : []))
    if (!readable.length)
      throw new CliError("HAMUR_E0134", diagnostic("HAMUR_E0134", { file, range: cores[0]!.span.range }))

    const registry = registryURL()
    const doc = await registryJson(registry, "hamur", { accept: ABBREVIATED })
    if (!isPackument(doc, "hamur"))
      throw new CliError("HAMUR_E0135", diagnostic("HAMUR_E0135", { registry: registry.shown, name: "hamur" }))
    const target = pickTarget(doc, typeof values.to === "string" ? values.to : undefined, registry.shown)
    const major = values.major === true
    const guard = (name: string, version: string, current: string): void => {
      if (major) return
      if (Bun.semver.order(version, current) < 0)
        throw new CliError("HAMUR_E0136", diagnostic("HAMUR_E0136", { name, version, current, target }))
      if (!Bun.semver.satisfies(version, compatibleRange(current)))
        throw new CliError("HAMUR_E0137", diagnostic("HAMUR_E0137", { name, version, current, changelog }))
    }
    guard("hamur", target, lowestOf(readable))

    const picks = new Map<string, string>([["hamur", target]])
    const docs = new Map<string, Packument>()
    const names = [...new Set(ranges.filter(({ lowest }) => lowest).map(({ span }) => span.name))]
    for (const name of names.filter((item) => item !== "hamur")) {
      const none = new CliError("HAMUR_E0231", diagnostic("HAMUR_E0231", { name, target }))
      const answer = await registryJson(registry, name.replace("/", "%2F"), { accept: ABBREVIATED, missing: none })
      if (!isPackument(answer, name))
        throw new CliError("HAMUR_E0135", diagnostic("HAMUR_E0135", { registry: registry.shown, name }))
      const pick = pickPackage(answer, name, target)
      if (!pick) throw none
      docs.set(name, answer)
      picks.set(name, pick)
    }
    for (const [name, answer] of docs) {
      for (const [peer, range] of Object.entries(versionPeers(answer, name, picks.get(name)!))) {
        const other = picks.get(peer)
        if (peer === "hamur" || other === undefined || Bun.semver.satisfies(other, range)) continue
        throw new CliError(
          "HAMUR_E0232",
          diagnostic("HAMUR_E0232", { name, version: String(picks.get(name)), peer, range, target, other }),
        )
      }
    }
    for (const name of docs.keys()) {
      const lowest = lowestOf(ranges.flatMap(({ span, lowest }) => (span.name === name && lowest ? [lowest] : [])))
      guard(name, picks.get(name)!, lowest)
    }

    const edits: Array<{ span: DependencySpan; range: string }> = []
    const changes: string[] = []
    const notes: string[] = []
    for (const { span, lowest } of ranges) {
      if (!lowest) {
        notes.push(span.name + " " + span.range + " is not a version range; left as it is")
        continue
      }
      const pick = picks.get(span.name)!
      if (span.range === pick) continue
      edits.push({ span, range: pick })
      changes.push(span.name + " " + (lowest === pick ? span.range : lowest) + " → " + pick)
    }

    for (const [adapter, answer] of docs) {
      if (!ADAPTER.test(adapter)) continue
      for (const [library, peer] of Object.entries(versionPeers(answer, adapter, picks.get(adapter)!))) {
        if (isFrameworkPackage(library)) continue
        for (const span of spans.filter(
          (item) =>
            item.name === library && LIBRARY_SECTIONS.has(item.section) && !edits.some((edit) => edit.span === item),
        )) {
          const raised = peerRaise(span.range, peer)
          if (raised === undefined) continue
          if (raised === "check") {
            notes.push(
              library +
                " " +
                span.range +
                " may not satisfy " +
                adapter +
                "'s peer range " +
                JSON.stringify(peer) +
                "; check it",
            )
            continue
          }
          edits.push({ span, range: raised })
          changes.push(library + " " + span.range + " → " + raised)
        }
      }
    }
    notes.push(...kept, ...overrideNotes(manifest))

    if (!edits.length) {
      const left = values["dry-run"] === true ? undefined : await unfinished(rootDir, target)
      if (left) return finish(context, rootDir, left, notes)
      for (const note of notes) out.line(note)
      out.line("Already on hamur " + target)
      return 0
    }
    const next = rewriteRanges(source, edits)

    if (values["dry-run"] === true) {
      for (const line of unifiedDiff("package.json", source, next)) out.line(line)
      for (const line of changes) out.line("would change " + line)
      if (values["no-install"] !== true && (await hasAgentsBlock(rootDir))) out.line("would change AGENTS.md")
      for (const note of notes) out.line(note)
      out.line("Changelog " + changelog)
      return 0
    }

    if (!(await writeAtomically(file, source, next)))
      throw new CliError("HAMUR_E0132", diagnostic("HAMUR_E0132", { file }))
    await Bun.write(join(rootDir, UNFINISHED), JSON.stringify({ target, changes }))
    return finish(context, rootDir, changes, notes)
  },
})
