import { readdir, readFile, rm, stat, writeFile } from "node:fs/promises"
import { join, relative, sep } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { shownPath } from "../build/paths.ts"
import { runBuild } from "../build/shared.ts"
import { buildLogger } from "../log/index.ts"
import { EMBEDDED_KEY } from "./embedded-key.ts"
import type { PublicAssets } from "./public-assets.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { isPublicPath } from "../shared/static.ts"

/** What `hamur build` writes below `.output/` besides a preset's own files. */
const OUTPUT_ENTRIES = ["public", "server", "server-edge", "hamur.json", "wrangler.json"]

const BATCH = 32
const EMBEDDED = "embedded-public.mjs"
const COMPILE_ENTRY = "compile-entry.mjs"

/** The executable's file name below `.output/`: `bunCompile.name`, with `.exe` added for a Windows target, the machine's own when none is set. */
export function executableName({ name = "app", target }: HamurContext["options"]["bunCompile"]): string {
  const windows = target === undefined ? process.platform === "win32" : target.startsWith("bun-windows-")
  return windows && !name.endsWith(".exe") ? `${name}.exe` : name
}

/** `embedded-public.mjs`, the table of `public-assets.json` and every public file (variants and prerendered pages too) as a `with { type: "file" }` import. */
async function embeddedModule(publicDir: string, table: PublicAssets["files"]): Promise<string> {
  const paths = (await readdir(publicDir, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => relative(publicDir, join(entry.parentPath, entry.name)).split(sep).join("/"))
    .filter(isPublicPath)
    .toSorted()
  const imports: string[] = []
  const files: string[] = []
  for (let i = 0; i < paths.length; i += BATCH) {
    const batch = await Promise.all(
      paths.slice(i, i + BATCH).map(async (path) => [path, await stat(join(publicDir, ...path.split("/")))] as const),
    )
    for (const [path, info] of batch) {
      const name = `file${imports.length}`
      imports.push(`import ${name} from ${JSON.stringify(join(publicDir, ...path.split("/")))} with { type: "file" };`)
      files.push(`${JSON.stringify(path)}: [${name}, ${info.size}, ${info.mtimeMs}]`)
    }
  }
  return [...imports, `export default { table: ${JSON.stringify(table)}, files: { ${files.join(", ")} } };`, ""].join(
    "\n",
  )
}

/**
 * The `Bun.build` options of the compile stage. `build.bytecode` unset or `true` adds `bytecode: true`, which Bun writes for ESM only
 * into a compiled executable; `"aot"` adds `compile.aot`, which Bun does not combine with bytecode.
 */
export function compileBuildOptions(
  { outputDir, bunCompile, build }: HamurContext["options"],
  entry: string,
): Bun.BuildConfig {
  return {
    entrypoints: [entry],
    target: "bun",
    format: "esm",
    minify: false,
    sourcemap: "none",
    ...(build.bytecode === false || build.bytecode === "aot" ? {} : { bytecode: true }),
    compile: {
      ...(build.bytecode === "aot" ? { aot: true } : {}),
      ...(bunCompile.target ? { target: bunCompile.target } : {}),
      outfile: join(outputDir, executableName(bunCompile)),
      autoloadDotenv: false,
      autoloadBunfig: false,
      autoloadTsconfig: false,
    },
  }
}

const BYTECODE_HINT = "; set build.bytecode to false to build the executable without bytecode"
const AOT_HINT = "; set build.bytecode to true to build the executable with bytecode instead"

function withHint(error: unknown, hint: string): unknown {
  if (error instanceof DiagnosticError)
    return error.code === "HAMUR_E1178"
      ? new DiagnosticError("HAMUR_E1178", error.text + hint, { cause: error })
      : error
  if (error instanceof Error) return new Error(error.message + hint, { cause: error })
  return new Error(String(error) + hint, { cause: error })
}

const EXCERPT = 160

const LINE_END = /\r\n|[\n\r\u2028\u2029]/
const HALF_CHARACTER = /^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/g
const LOOK_BACK = 300
const WORKERS_MODULE = /["'`]cloudflare:(?:workers|sockets)["'`](?:(?!import\s*\()[\s\S])*$/

/** Whether Hamur's own server code causes the warning, on a path this preset never takes: the read of `public-assets.json`, or an `import()` of a module of Workers named in the code just `before` it. */
const isOwnWarning = (message: string, before: string): boolean =>
  message.includes("TS100098")
    ? message.includes("public-assets.json")
    : message.includes("TS100064") && WORKERS_MODULE.test(before.slice(-LOOK_BACK).replace(/import\s*\(\s*$/, ""))

/**
 * The warnings of an ahead-of-time compile that succeeded, each `<file>:<line>:<column>: <message>` and its source cut around the
 * column. Bun leaves `lineText` empty for a line over 1000 bytes, as a minified bundle has, so the source is read from the file.
 */
export async function aotWarnings(
  rootDir: string,
  logs: readonly Pick<BuildMessage, "level" | "message" | "position">[],
): Promise<string[]> {
  const sources = new Map<string, string[]>()
  const linesOf = async (file: string): Promise<string[]> => {
    let lines = sources.get(file)
    if (!lines) sources.set(file, (lines = (await readFile(file, "utf8").catch(() => "")).split(LINE_END)))
    return lines
  }
  const shown: string[] = []
  for (const { level, message, position } of logs) {
    if (level !== "warning") continue
    if (!position?.file) {
      if (!isOwnWarning(message, "")) shown.push(message)
      continue
    }
    const { file, line, column } = position
    const lines = await linesOf(file)
    const source = lines[line - 1] || position.lineText || ""
    const above = lines.slice(Math.max(0, line - 6), line - 1)
    if (isOwnWarning(message, [...above, source.slice(0, column - 1)].join("\n"))) continue
    const from = Math.max(0, column - 1 - EXCERPT / 2)
    const excerpt = source
      .slice(from, from + EXCERPT)
      .replace(HALF_CHARACTER, "")
      .trim()
    const place = `${shownPath(rootDir, file)}:${line}:${column}: ${message}`
    shown.push(excerpt ? `${place}\n  ${excerpt}` : place)
  }
  return shown
}

/**
 * Compiles the finished bun server (`.output/server/index.mjs`, placeholders already replaced) into `.output/<name>`.
 * A wrapper entry hands the embedded files to the server's reader through `globalThis` before the server loads, so the server
 * bundle built for the prerender is the one that ships; then `.output/server/` is removed, the executable holds it.
 */
export async function finalizeBunCompile(hamur: HamurContext): Promise<void> {
  const { outputDir } = hamur.options
  const server = join(outputDir, "server")
  const table = (JSON.parse(await readFile(join(server, "public-assets.json"), "utf8")) as PublicAssets).files
  await writeFile(join(server, EMBEDDED), await embeddedModule(join(outputDir, "public"), table))
  const entry = join(server, COMPILE_ENTRY)
  await writeFile(
    entry,
    [
      `import embedded from "./${EMBEDDED}";`,
      `globalThis[Symbol.for(${JSON.stringify(EMBEDDED_KEY)})] = embedded;`,
      `export default (await import("./index.mjs")).default;`,
      "",
    ].join("\n"),
  )
  const { bytecode } = hamur.options.build
  let logs: Bun.BuildOutput["logs"]
  try {
    ;({ logs } = await runBuild(compileBuildOptions(hamur.options, entry), "compile", hamur))
  } catch (error) {
    if (bytecode === false) throw error
    throw withHint(error, bytecode === "aot" ? AOT_HINT : BYTECODE_HINT)
  }
  const warnings = bytecode === "aot" ? await aotWarnings(hamur.options.rootDir, logs) : []
  if (warnings.length)
    buildLogger("hamur").warn(diagnostic("HAMUR_W2487", diagnostic("HAMUR_W2487", { warnings: warnings.join("\n") })))
  await rm(server, { recursive: true, force: true })
}

const hostIsMusl = (): boolean => {
  if (process.platform !== "linux") return false
  const { header } = process.report.getReport() as { header?: { glibcVersionRuntime?: string } }
  return !header?.glibcVersionRuntime
}

/** The error of a `bunCompile.target` whose system, processor or libc is not the build's, the only one Bun compiles ahead of time for. Without `-musl` a Linux target is the libc of the Bun that builds. */
export function aotTargetProblem(
  target: Bun.Build.CompileTarget | undefined,
  { platform, arch, isMusl = hostIsMusl }: { platform: string; arch: string; isMusl?: () => boolean } = process,
): string | undefined {
  if (target === undefined) return undefined
  const host = `${platform === "win32" ? "windows" : platform}-${arch}`
  const [, system, processor, ...rest] = target.split("-")
  const otherLibc = rest.includes("musl") && !isMusl()
  const same = `${system}-${processor === "aarch64" ? "arm64" : processor}` === host
  if (same && !otherLibc) return undefined
  return `build.bytecode "aot" cannot build bunCompile.target ${JSON.stringify(target)} on ${host}${same ? "-glibc" : ""}: Bun compiles ahead of time only for the platform the build runs on; build on that platform, or set build.bytecode to true`
}

/** What an executable cannot take: an external package, a second bundle, a name Hamur writes itself, another platform compiled ahead of time. */
export function bunCompileProblems(hamur: HamurContext): string[] {
  const problems: string[] = []
  for (const name of hamur.options.build?.external ?? [])
    problems.push(`build.external ${JSON.stringify(name)} cannot run in a bun-compile executable: it is not embedded`)
  if (Object.keys(hamur.options.build?.serverBundles ?? {}).length)
    problems.push('build.serverBundles is not supported on the "bun-compile" preset: the executable is one file')
  const file = executableName(hamur.options.bunCompile)
  if (OUTPUT_ENTRIES.includes(file))
    problems.push(`bunCompile.name ${JSON.stringify(file)} is a file Hamur writes into .output/; choose another name`)
  if (hamur.options.build?.bytecode === "aot") {
    const problem = aotTargetProblem(hamur.options.bunCompile.target)
    if (problem) problems.push(problem)
  }
  return problems
}
