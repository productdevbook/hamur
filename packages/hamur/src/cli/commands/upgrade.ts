import { realpath, stat } from "node:fs/promises"
import { basename, isAbsolute, join, relative, resolve, sep } from "node:path"
import pkg from "../../../package.json" with { type: "json" }
import {
  dependencySpans,
  isPackument,
  lowestVersion,
  overrideNotes,
  peerRaise,
  pickTarget,
  pickVersion,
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
import { diagnostic } from "../../shared/diagnostic-link.ts"
import { compatibleRange, isFrameworkPackage } from "../../shared/packages.ts"
import { checkPlan, planDiff, planFixes, uncommitted, writePlan } from "../migrate/engine.ts"
import { fixes } from "../migrate/deprecations.ts"
import { CliError, defineCommand, type CommandContext } from "../types.ts"
import { removeTree } from "./cleanup.ts"
import { liveDevLock } from "../../dev/lock.ts"
import { hasAgentsBlock } from "../agents.ts"
import { packageManager } from "./info.ts"

const ADAPTER = /^@hamur\/adapter-[a-z0-9-]+$/
const LIBRARY_SECTIONS = new Set(["dependencies", "devDependencies", "optionalDependencies"])

const ABBREVIATED = "application/vnd.npm.install-v1+json"

const lowestOf = (versions: string[]): string => versions.reduce((a, b) => (Bun.semver.order(a, b) <= 0 ? a : b))

const counted = (count: number, word: string): string => `${count} ${word}${count === 1 ? "" : "s"}`
const posix = (path: string): string => path.split(sep).join("/")

/** The installed binary writes its own agent rules block; its line, or why `AGENTS.md` was left as it is. */
async function agentsStep(rootDir: string): Promise<string> {
  const bin = join(rootDir, "node_modules", ".bin", "hamur")
  if (!(await stat(bin).catch(() => undefined))) return "AGENTS.md left as it is: " + bin + " not found"
  const child = Bun.spawn([bin, "agents", rootDir], { cwd: rootDir, stdin: "ignore", stdout: "pipe", stderr: "pipe" })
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
    throw new CliError(
      "HAMUR_E0214",
      "--fix cannot be combined with --to, --major or --no-install; run hamur upgrade, then hamur upgrade --fix",
    )
  }
  const given = resolve(root)
  if (!(await stat(given).catch(() => undefined))?.isDirectory())
    throw new CliError("HAMUR_E0016", "Root directory not found: " + given)
  let rootDir = given
  let dirs = ["app", "server", "shared", "modules"].map((name) => join(given, name))
  let skipped = [".hamur", ".output"]
  let configFile: string | undefined
  try {
    const config = await loadConfig({ rootDir: given, ...flags })
    rootDir = config.rootDir
    dirs = [config.srcDir, config.serverDir, join(rootDir, "shared"), join(rootDir, "modules")]
    skipped = [config.buildDir, config.outputDir, config.cacheDir]
    configFile = await configFileOf(given, flags.configFile).catch(() => undefined)
  } catch (error) {
    if (flags.configFile !== undefined || flags.set?.length) throw error
    buildLogger("hamur").warn(
      diagnostic(
        "HAMUR_W0215",
        "Config not loaded (" +
          (error instanceof Error ? error.message : String(error)) +
          "); fixing app, server, shared and modules",
      ),
    )
  }
  const real = await realpath(rootDir).catch(() => undefined)
  if (!real) throw new CliError("HAMUR_E0016", "Root directory not found: " + rootDir)
  const inside = (path: string): string | undefined => {
    const found = relative(rootDir, path)
    return found === ".." || found.startsWith(".." + sep) || isAbsolute(found) ? undefined : posix(found)
  }
  const roots = [...new Set([...dirs, ...(configFile ? [configFile] : [])].flatMap((path) => inside(path) ?? []))]
  const skip = skipped.flatMap((path) => (basename(path).startsWith(".") ? [] : [basename(path)]))
  const plan = await planFixes(real, roots, skip, fixes)
  await checkPlan(real, root, plan)
  const dry = values["dry-run"] === true
  if (dry) for (const line of planDiff(plan)) out.line(line)
  else if (plan.changes.length) {
    if (values.force !== true && uncommitted(real))
      throw new CliError("HAMUR_E0205", `${root} has uncommitted changes; commit them first, or pass --force`)
    await writePlan(real, plan, "upgrade")
  }
  if (!plan.fixed.length && !plan.left.length) out.line("No deprecated API in use")
  for (const { id, uses, files } of plan.fixed)
    out.line(
      `${id}: ${dry ? "would rewrite " + counted(uses, "use") : counted(uses, "use") + " rewritten"} in ${counted(files, "file")}`,
    )
  for (const { path, line, id, reason } of plan.left) out.line(`  ${path}:${line} ${id}: ${reason}`)
  return 0
}

export const upgrade = defineCommand({
  name: "upgrade",
  summary: "Move hamur to a version, and each @hamur/* package to its newest version that accepts it",
  usage:
    "hamur upgrade [root] [--to <version|latest|next>] [--major] [--dry-run] [--no-install] [--fix] [--force] [--debug]",
  positional: "root",
  loadsConfig: true,
  options: upgradeOptions,
  async run(context) {
    const { root, values, out } = context
    if (values.force === true && values.fix !== true) throw new CliError("HAMUR_E0216", "--force needs --fix")
    if (values.fix === true) return fix(context)
    const rootDir = resolve(root)
    if (!(await stat(rootDir).catch(() => undefined))?.isDirectory())
      throw new CliError("HAMUR_E0016", "Root directory not found: " + rootDir)
    const file = join(rootDir, "package.json")
    const source = await Bun.file(file)
      .text()
      .catch(() => undefined)
    if (source === undefined) throw new CliError("HAMUR_E0126", "No package.json in " + rootDir)
    let manifest: unknown
    let spans: DependencySpan[]
    try {
      manifest = JSON.parse(source)
      spans = dependencySpans(source)
    } catch (error) {
      throw new CliError(
        "HAMUR_E0127",
        file + " is not valid JSON: " + (error instanceof Error ? error.message : String(error)),
      )
    }
    const own = spans.filter((span) => isFrameworkPackage(span.name) && span.section !== "peerDependencies")
    const kept = spans
      .filter((span) => isFrameworkPackage(span.name) && span.section === "peerDependencies")
      .map((span) => "peerDependencies " + JSON.stringify(span.name) + " is left as it is; check it")
    if (!own.length) throw new CliError("HAMUR_E0133", "No hamur or @hamur/* package in " + file)
    const ranges = own.map((span) => ({ span, lowest: lowestVersion(span.range) }))
    const cores = ranges.filter(({ span }) => span.name === "hamur")
    if (!cores.length)
      throw new CliError(
        "HAMUR_E0230",
        "No hamur in " +
          file +
          "; hamur upgrade picks the @hamur/* versions that accept a hamur version, so add hamur first",
      )
    const readable = cores.flatMap(({ lowest }) => (lowest ? [lowest] : []))
    if (!readable.length)
      throw new CliError(
        "HAMUR_E0134",
        "hamur in " +
          file +
          " is not a version range (" +
          cores[0]!.span.range +
          "); hamur upgrade changes version ranges only",
      )

    const registry = registryURL()
    const doc = await registryJson(registry, "hamur", { accept: ABBREVIATED })
    if (!isPackument(doc, "hamur"))
      throw new CliError("HAMUR_E0135", registry.shown + " did not answer with a package for hamur")
    const target = pickTarget(doc, typeof values.to === "string" ? values.to : undefined, registry.shown)
    const changelog = pkg.hamur.docsURL + "/changelog"
    const major = values.major === true
    const guard = (name: string, version: string, current: string): void => {
      if (major) return
      if (Bun.semver.order(version, current) < 0)
        throw new CliError(
          "HAMUR_E0136",
          name +
            " " +
            version +
            " is older than " +
            current +
            " in package.json; run hamur upgrade --to " +
            target +
            " --major to move back",
        )
      if (!Bun.semver.satisfies(version, compatibleRange(current)))
        throw new CliError(
          "HAMUR_E0137",
          name +
            " " +
            version +
            " has breaking changes since " +
            current +
            "; read " +
            changelog +
            " and run hamur upgrade --major",
        )
    }
    guard("hamur", target, lowestOf(readable))

    const picks = new Map<string, string>([["hamur", target]])
    const docs = new Map<string, Packument>()
    const names = [...new Set(ranges.filter(({ lowest }) => lowest).map(({ span }) => span.name))]
    for (const name of names.filter((item) => item !== "hamur")) {
      const none = new CliError("HAMUR_E0231", "No version of " + name + " accepts hamur " + target)
      const answer = await registryJson(registry, name.replace("/", "%2F"), { accept: ABBREVIATED, missing: none })
      if (!isPackument(answer, name))
        throw new CliError("HAMUR_E0135", registry.shown + " did not answer with a package for " + name)
      const pick = pickVersion(answer, name, target)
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
          name +
            " " +
            picks.get(name) +
            " needs " +
            peer +
            " " +
            range +
            ", and hamur " +
            target +
            " takes " +
            peer +
            " " +
            other,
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
      if (span.range === "^" + pick) continue
      edits.push({ span, range: "^" + pick })
      changes.push(span.name + " " + lowest + " → " + pick)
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
      for (const note of notes) out.line(note)
      out.line("Already on hamur " + target)
      return 0
    }
    const next = rewriteRanges(source, edits)

    if (values["dry-run"] === true) {
      for (const line of unifiedDiff("package.json", source, next)) out.line(line)
      for (const line of changes) out.line("would change " + line)
      if (await hasAgentsBlock(rootDir)) out.line("would change AGENTS.md")
      for (const note of notes) out.line(note)
      out.line("Changelog " + changelog)
      return 0
    }

    if (!(await writeAtomically(file, source, next)))
      throw new CliError("HAMUR_E0132", file + " changed while hamur upgrade ran; nothing was written, run it again")
    if (values["no-install"] !== true) {
      const detected = (await packageManager(rootDir)).split(" ")[0]!
      const manager = detected === "unknown" ? "bun" : detected
      const command = manager + " install"
      const bin = Bun.which(manager)
      if (!bin)
        throw new CliError(
          "HAMUR_E0128",
          "Install failed: " + manager + " is not on PATH; package.json was changed, run " + command,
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
          "Install failed: " + command + " exited with " + code + "; package.json was changed, run it again",
        )
    }
    const running = await liveDevLock(join(rootDir, ".hamur"))
    if (running)
      out.line("Kept .hamur/: hamur dev runs there (pid " + running.pid + "); run hamur dev stop and hamur cleanup")
    else await removeTree(join(rootDir, ".hamur"))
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
  },
})
