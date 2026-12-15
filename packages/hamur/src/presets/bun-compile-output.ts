import { readdir, readFile, rm, stat, writeFile } from "node:fs/promises"
import { join, relative, sep } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { runBuild } from "../build/shared.ts"
import { EMBEDDED_KEY } from "./embedded-key.ts"
import type { PublicAssets } from "./public-assets.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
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

/** The `Bun.build` options of the compile stage; `bytecode: true` is added unless `build.bytecode` is `false`; Bun writes ESM bytecode only into a compiled executable. */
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
    ...(build.bytecode === false ? {} : { bytecode: true }),
    compile: {
      ...(bunCompile.target ? { target: bunCompile.target } : {}),
      outfile: join(outputDir, executableName(bunCompile)),
      autoloadDotenv: false,
      autoloadBunfig: false,
      autoloadTsconfig: false,
    },
  }
}

const BYTECODE_HINT = "; set build.bytecode to false to build the executable without bytecode"

function withBytecodeHint(error: unknown): unknown {
  if (error instanceof DiagnosticError)
    return error.code === "HAMUR_E1178"
      ? new DiagnosticError("HAMUR_E1178", error.text + BYTECODE_HINT, { cause: error })
      : error
  if (error instanceof Error) return new Error(error.message + BYTECODE_HINT, { cause: error })
  return new Error(String(error) + BYTECODE_HINT, { cause: error })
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
  try {
    await runBuild(compileBuildOptions(hamur.options, entry), "compile", hamur)
  } catch (error) {
    if (hamur.options.build.bytecode === false) throw error
    throw withBytecodeHint(error)
  }
  await rm(server, { recursive: true, force: true })
}

/** What an executable cannot take: an external package, a second bundle, a name Hamur writes itself. */
export function bunCompileProblems(hamur: HamurContext): string[] {
  const problems: string[] = []
  for (const name of hamur.options.build?.external ?? [])
    problems.push(`build.external ${JSON.stringify(name)} cannot run in a bun-compile executable: it is not embedded`)
  if (Object.keys(hamur.options.build?.serverBundles ?? {}).length)
    problems.push('build.serverBundles is not supported on the "bun-compile" preset: the executable is one file')
  const file = executableName(hamur.options.bunCompile)
  if (OUTPUT_ENTRIES.includes(file))
    problems.push(`bunCompile.name ${JSON.stringify(file)} is a file Hamur writes into .output/; choose another name`)
  return problems
}
