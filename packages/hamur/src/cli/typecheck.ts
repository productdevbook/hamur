import { readdir, realpath } from "node:fs/promises"
import { delimiter, dirname, isAbsolute, join, relative, resolve, sep } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { fromRealPath, realPath, shownPath } from "../build/paths.ts"
import { codedDiagnostic, type Diagnostic } from "./diagnostic.ts"
import type { Output } from "./output.ts"
import { CliError } from "./types.ts"

interface Checker {
  package: string
  bin: string
  install: string
}

const TSC: Checker = {
  package: "typescript",
  bin: "tsc",
  install: "Install typescript to type-check this app (bun add -d typescript)",
}
const VUE_TSC: Checker = {
  package: "vue-tsc",
  bin: "vue-tsc",
  install: "Install vue-tsc to type-check .vue files (bun add -d vue-tsc)",
}
const SVELTE_CHECK: Checker = {
  package: "svelte-check",
  bin: "svelte-check",
  install: "Install svelte-check to type-check .svelte files (bun add -d svelte-check)",
}

const NGC: Checker = {
  package: "@angular/compiler-cli",
  bin: "ngc",
  install: "Install @angular/compiler-cli to type-check Angular templates (bun add -d @angular/compiler-cli)",
}

const ERROR_LINE = /\berror (?:TS|NG)\d+:|\(\d+,\d+\): error: /
const TSC_LINE = /^(?<file>.+?)\((?<line>\d+),(?<column>\d+)\): error(?: (?<code>TS\d+|NG\d+))?: (?<message>[\s\S]*)$/
const NGC_LINE = /^(?<file>.+?):(?<line>\d+):(?<column>\d+) - error (?<code>(?:NG|TS)\d+): (?<message>[\s\S]*)$/
const BARE_LINE = /\berror (?<code>(?:TS|NG)\d+): (?<message>[\s\S]*)$/
const SVELTE_START = /^\d+ (WARNING|START|COMPLETED) /
const SVELTE_ERROR = /^\d+ ERROR ("(?:[^"\\]|\\.)*") (\d+):(\d+) ("(?:[^"\\]|\\.)*")$/

/** A checker prints a file relative to its working directory, which is the real path of the root; the path from the root as given. */
function fromCheckerCwd(rootDir: string, file: string): string {
  const path = file.split("\\").join("/")
  return relative(rootDir, fromRealPath([rootDir])(resolve(realPath(rootDir), path)))
    .split(sep)
    .join("/")
}

const PLACE = /^\/\/ (.+:\d+:\d+)$/
const QUERY_FILE = "queries.check.ts"

/** The warnings of one failed call of `check` in the generated file of the query check: the place the comment above it names and a message for each line after it. */
export function queryWarnings(text: string, line: number, rootDir: string): Diagnostic[] {
  const lines = text.split("\n")
  const above: string[] = []
  for (let at = line - 2; at >= 0 && lines[at]!.startsWith("// ") && !lines[at]!.startsWith("// skipped "); at--)
    above.unshift(lines[at]!)
  const place = PLACE.exec(above[0] ?? "")?.[1]
  if (place === undefined) return []
  const messages = above.slice(1).map((entry) => entry.slice(3))
  return (messages.length ? messages : ["the row the query returns differs from the type it names"]).map((message) =>
    codedDiagnostic("HAMUR_W1360", message, place, rootDir),
  )
}

/** One counted checker line as a diagnostic; a line without a file and position keeps its code and message, or the whole line. */
export function readErrorLine(line: string, source: string, rootDir = "."): Diagnostic {
  const found = (TSC_LINE.exec(line) ?? NGC_LINE.exec(line))?.groups
  if (!found) {
    const bare = BARE_LINE.exec(line)?.groups
    return {
      severity: "error",
      ...(bare ? { code: bare.code } : {}),
      message: bare ? bare.message! : line.trim(),
      source,
    }
  }
  const file = found.file!
  return {
    severity: "error",
    ...(found.code === undefined ? {} : { code: found.code }),
    message: found.message!,
    file: isAbsolute(file) ? shownPath(rootDir, file) : fromCheckerCwd(rootDir, file),
    line: Number(found.line),
    column: Number(found.column),
    source,
  }
}

async function exists(path: string): Promise<boolean> {
  return Bun.file(path).exists()
}

async function findPackage(root: string, name: string): Promise<string | undefined> {
  for (let dir = resolve(root); ; dir = dirname(dir)) {
    const directory = join(dir, "node_modules", name)
    if (await exists(join(directory, "package.json"))) return directory
    if (dirname(dir) === dir) return undefined
  }
}

async function binPath(root: string, checker: Checker): Promise<string> {
  const directory = await findPackage(root, checker.package)
  if (!directory) {
    if (await exists(join(root, ".pnp.cjs")))
      throw new CliError(
        "HAMUR_E0084",
        `Yarn Plug'n'Play is not supported by hamur typecheck (it looks for node_modules/${checker.package}); set nodeLinker: node-modules`,
      )
    throw new CliError("HAMUR_E0085", checker.install)
  }
  const manifest = (await Bun.file(join(directory, "package.json")).json()) as { bin?: string | Record<string, string> }
  const bin = typeof manifest.bin === "string" ? manifest.bin : manifest.bin?.[checker.bin]
  if (!bin) throw new CliError("HAMUR_E0086", `${checker.package} in ${directory} has no ${checker.bin} binary`)
  return join(directory, bin)
}

interface Ran {
  stdout: string
  stderr: string
  code: number
}

async function run(cwd: string, runtime: string, args: string[]): Promise<Ran> {
  const proc = Bun.spawn([runtime, ...args], {
    cwd,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1" },
  })
  const stop = () => proc.kill()
  process.on("SIGTERM", stop)
  process.on("SIGINT", stop)
  try {
    const [stdout, stderr, code] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ])
    return { stdout, stderr, code }
  } finally {
    process.off("SIGTERM", stop)
    process.off("SIGINT", stop)
  }
}

/** Bun puts a `node` that is Bun itself first on PATH; vue-tsc and svelte-check under it check nothing and pass. */
async function realNode(): Promise<string | undefined> {
  const bun = await realpath(process.execPath).catch(() => process.execPath)
  for (const dir of (process.env.PATH ?? "").split(delimiter)) {
    if (dir === "") continue
    const candidate = join(dir, process.platform === "win32" ? "node.exe" : "node")
    if (!(await exists(candidate)) || (await realpath(candidate).catch(() => candidate)) === bun) continue
    const probe = Bun.spawnSync([candidate, "-p", "String(Boolean(process.versions.bun))"], {
      stdout: "pipe",
      stderr: "ignore",
    })
    if (probe.exitCode === 0 && probe.stdout.toString().trim() === "false") return candidate
  }
  return undefined
}

async function nodeFor(checker: Checker): Promise<string> {
  const node = await realNode()
  if (!node)
    throw new CliError(
      "HAMUR_E0087",
      `${checker.package} needs Node ≥ 24 on PATH (the only node found is Bun's, under which it checks nothing)`,
    )
  return node
}

async function assertTypescriptSupported(root: string, checker: Checker): Promise<void> {
  const directory = await findPackage(root, "typescript")
  if (!directory) return
  const { version } = (await Bun.file(join(directory, "package.json")).json()) as { version?: string }
  if (version === undefined || Number.parseInt(version, 10) < 7) return
  throw new CliError(
    "HAMUR_E0202",
    checker === NGC
      ? `hamur typecheck: ngc cannot run with typescript ${version} (the Angular compiler needs typescript 6.0); set "typescript": "~6.0.3" in devDependencies and run bun install`
      : `hamur typecheck: ${checker.package} cannot run with typescript ${version} (it loads typescript/lib/tsc.js, which TypeScript 7 does not ship); set "typescript": "~6.0.3" in devDependencies and run bun install`,
  )
}

/** The adapter's own peer check would name the same package without `-d`: this runs before the adapter loads. */
export async function assertCheckerInstalled(root: string, framework: string): Promise<void> {
  if (framework === "angular") await binPath(root, NGC)
}

async function hasReferences(tsconfig: string): Promise<boolean> {
  return /"references"\s*:/.test(await Bun.file(tsconfig).text())
}

const lines = (text: string) => text.split("\n").filter((line) => line.trim() !== "")

function svelteOutput(ran: Ran): string[] {
  const kept: string[] = []
  for (const line of lines(ran.stdout)) {
    const record = SVELTE_ERROR.exec(line)
    if (record)
      kept.push(
        `${JSON.parse(record[1]!) as string}(${record[2]},${record[3]}): error: ${JSON.parse(record[4]!) as string}`,
      )
    else if (!SVELTE_START.test(line)) kept.push(line)
  }
  return [...kept, ...lines(ran.stderr)]
}

export interface TypecheckResult {
  errors: number
  code: number
  output: string[]
  /** The binaries that ran, in order. */
  checkers: string[]
  diagnostics: Diagnostic[]
}

/** The app's own checker, then each island library's on its project, from the node_modules of the root, run after typegen. */
export async function typecheck(hamur: HamurContext): Promise<TypecheckResult> {
  const { rootDir: root, buildDir, framework } = hamur.options
  const tsconfig = join(root, "tsconfig.json")
  const result: TypecheckResult = { errors: 0, code: 0, output: [], checkers: [], diagnostics: [] }
  const seen = new Set<string>()
  const queryPath = relative(root, join(buildDir, "types", QUERY_FILE))
    .split(sep)
    .join("/")
  const queryText = await Bun.file(join(buildDir, "types", QUERY_FILE))
    .text()
    .catch(() => "")
  let skipping = false
  let current: Diagnostic | undefined
  /** Whether the error line names a file under one of `dirs`; ngc prints a file relative to the folder of its project. */
  const isIn = (line: string, dirs: readonly string[]) => {
    const file = (TSC_LINE.exec(line) ?? NGC_LINE.exec(line))?.groups?.file
    if (!file) return false
    const path = resolve(realPath(buildDir), file)
    return dirs.some((dir) => path.startsWith(`${dir}${sep}`))
  }
  // The app, server and shared contexts all include `shared/`, so one mistake is reported by each project.
  // Returns whether every error of the output is under `elsewhere`, whose own project reports it.
  const add = (output: string[], checker: Checker, elsewhere: readonly string[] = []) => {
    if (!result.checkers.includes(checker.bin)) result.checkers.push(checker.bin)
    current = undefined
    let found = 0
    let left = 0
    for (const line of output) {
      if (ERROR_LINE.test(line)) {
        found++
        const queried = TSC_LINE.exec(line)?.groups
        const warnings =
          queried && fromCheckerCwd(root, queried.file!) === queryPath
            ? queryWarnings(queryText, Number(queried.line), root)
            : []
        if (warnings.length > 0) {
          left++
          skipping = true
          if (!seen.has(line)) {
            seen.add(line)
            result.diagnostics.push(...warnings)
          }
          continue
        }
        const away = elsewhere.length > 0 && isIn(line, elsewhere)
        if (away) left++
        skipping = away || seen.has(line)
        if (skipping) continue
        seen.add(line)
        result.errors++
        current = readErrorLine(line, checker.bin, root)
        result.diagnostics.push(current)
      } else if (skipping && /^\s/.test(line)) continue
      else {
        skipping = false
        if (current && /^\s/.test(line)) current.message += `\n${line.trimEnd()}`
        else current = undefined
      }
      result.output.push(line)
    }
    return found > 0 && found === left
  }
  const tsLike = async (checker: Checker, runtime: string, args: string[]) => {
    const ran = await run(root, runtime, [await binPath(root, checker), ...args, "--pretty", "false"])
    if (!add(lines(ran.stdout + ran.stderr), checker)) result.code ||= ran.code
  }
  const runtimeFor = async (checker: Checker) =>
    checker === TSC ? ((await realNode()) ?? process.execPath) : nodeFor(checker)
  const layers = (await readdir(buildDir)).filter((entry) => /^tsconfig\.layers-.+\.json$/.test(entry)).sort()
  const packages = (await readdir(buildDir))
    .filter((entry) => /^tsconfig\.packages-angular-.+\.json$/.test(entry))
    .sort()
  // An Angular package linked in source is checked on its own project, with its own compiler options, not on the app's.
  const owned = await Promise.all(
    packages.map(async (entry) => {
      const { extends: config } = (await Bun.file(join(buildDir, entry)).json()) as { extends: string }
      return realPath(dirname(resolve(realPath(buildDir), config)))
    }),
  )
  const ngc = async (project: string, elsewhere: readonly string[] = []) => {
    await assertTypescriptSupported(root, NGC)
    const ran = await run(root, await nodeFor(NGC), [await binPath(root, NGC), "-p", project])
    if (!add(lines(Bun.stripANSI(ran.stdout + ran.stderr)), NGC, elsewhere)) result.code ||= ran.code
  }

  if (framework === "svelte" || framework === "angular") {
    if (framework === "svelte") {
      await assertTypescriptSupported(root, SVELTE_CHECK)
      const bin = await binPath(root, SVELTE_CHECK)
      const ran = await run(root, await nodeFor(SVELTE_CHECK), [
        bin,
        "--tsconfig",
        join(buildDir, "tsconfig.app.json"),
        "--output",
        "machine",
      ])
      add(svelteOutput(ran), SVELTE_CHECK)
      result.code ||= ran.code
    } else {
      await ngc(join(buildDir, "tsconfig.app.json"), owned)
    }
    const others = ["server", "shared", "node", "sw"].map((name) => join(buildDir, `tsconfig.${name}.json`))
    for (let at = others.length - 1; at >= 0; at--) if (!(await exists(others[at]!))) others.splice(at, 1)
    await tsLike(TSC, await runtimeFor(TSC), ["-b", ...others, "--noEmit"])
  } else {
    if (!(await exists(tsconfig)))
      throw new CliError(
        "HAMUR_E0088",
        `${tsconfig} does not exist; hamur typecheck checks the project it describes (hamur init writes one)`,
      )
    const checker = framework === "vue" ? VUE_TSC : TSC
    if (checker === VUE_TSC) await assertTypescriptSupported(root, VUE_TSC)
    const runtime = await runtimeFor(checker)
    await tsLike(
      checker,
      runtime,
      (await hasReferences(tsconfig)) ? ["-b", tsconfig, "--noEmit"] : ["--noEmit", "-p", tsconfig],
    )
    for (const layer of layers) await tsLike(checker, runtime, ["--noEmit", "-p", join(buildDir, layer)])
  }
  for (const library of (hamur.islandLibraries ?? []).map(({ name }) => name)) {
    const project = join(buildDir, `tsconfig.islands-${library}.json`)
    if (!(await exists(project))) continue
    if (library === "svelte") {
      await assertTypescriptSupported(root, SVELTE_CHECK)
      const ran = await run(root, await nodeFor(SVELTE_CHECK), [
        await binPath(root, SVELTE_CHECK),
        "--tsconfig",
        project,
        "--output",
        "machine",
      ])
      add(svelteOutput(ran), SVELTE_CHECK)
      result.code ||= ran.code
    } else if (library === "angular") {
      await ngc(project, owned)
    } else {
      const checker = library === "vue" ? VUE_TSC : TSC
      if (checker === VUE_TSC) await assertTypescriptSupported(root, VUE_TSC)
      await tsLike(checker, await runtimeFor(checker), ["--noEmit", "-p", project])
    }
  }
  for (const entry of packages) await ngc(join(buildDir, entry))
  return result
}

/** Writes a result as `hamur typecheck` and the `build.typecheck` gate do; returns the exit code. */
export function report(result: TypecheckResult, out: Output): number {
  for (const line of result.output) out.detail(line)
  for (const diagnostic of result.diagnostics) out.diagnostic(diagnostic)
  out.result({ checkers: result.checkers, errors: result.errors, checkerExitCode: result.code })
  out.summary(`Checked with ${result.checkers.join(" and ")}`)
  if (result.errors > 0) {
    out.detail(`Type errors: ${result.errors}`)
    return 1
  }
  if (result.code !== 0) {
    out.line(`The type checker exited with code ${result.code}`)
    return 1
  }
  out.detail("Type check passed")
  return 0
}
