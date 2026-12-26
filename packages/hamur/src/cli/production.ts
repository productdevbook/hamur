import { realpath } from "node:fs/promises"
import { resolve } from "node:path"
import { loadedFromDotenv } from "../config/dotenv.ts"

const PRODUCTION_COMMANDS = new Set(["build", "generate", "preview", "deploy"])
const ROOT_COMMANDS = new Set([
  ...PRODUCTION_COMMANDS,
  "typegen",
  "typecheck",
  "info",
  "db",
  "i18n",
  "cms",
  "polar",
  "task",
  "cleanup",
])
const VALUE_OPTIONS = new Set([
  "--preset",
  "--dotenv",
  "--mode",
  "--port",
  "--host",
  "--connection",
  "--payload",
  "--config",
  "--set",
  "--log-level",
  "--to",
  "--site",
  "--token",
  "--collection",
  "--map",
  "--path",
  "--routes",
  "--insights",
  "--openapi",
  "--from",
  "--format",
])
/** Options whose value is never a flag, so a following flag means the value is missing. */
const FLAG_FREE = new Set([
  "--host",
  "--mode",
  "--config",
  "--set",
  "--log-level",
  "--to",
  "--site",
  "--token",
  "--collection",
  "--map",
  "--path",
  "--routes",
  "--insights",
  "--openapi",
  "--from",
  "--format",
])
/** Files named from where the command was typed. */
const CWD_PATHS = new Set(["--to", "--insights", "--from"])
/** The values `--analyze` also takes as the next argument. */
export const ANALYZE_MODES = ["text", "html", "json", "pdf"]

/** The positionals before the root: `hamur db <command> [root]`, `hamur db new <name> [root]`, `hamur i18n extract [root]`, `hamur cms <command> [root]`, `hamur cms import <format> <file> [root]`, `hamur polar <command> [root]`, `hamur task list [root]`, `hamur task run <name> [root]`. */
function leading(command: string, first: string | undefined): number {
  if (command === "task") return first === "run" ? 2 : 1
  if (command === "cms" && first === "import") return 3
  if (command === "i18n" || command === "cms" || command === "polar") return 1
  if (command !== "db") return 0
  return first === "new" ? 2 : 1
}

interface RootArgs {
  /** The arguments with the root replaced by `.`, and the files of `--dotenv`, `--to`, `--insights`, `--from` and an import made absolute. */
  argv: string[]
  root: string
}

function rootArgs(argv: string[]): RootArgs {
  const result = [...argv]
  let root = "."
  let rootAt = -1
  const paths: Array<{ at: number; name: string; prefix: string }> = []
  const positionals: string[] = []
  const isImport = () => argv[0] === "cms" && positionals[0] === "import"
  for (let i = 1; i < argv.length; i++) {
    const arg = argv[i]!
    if (!arg.startsWith("-")) {
      positionals.push(arg)
      if (isImport() && positionals.length === 3) result[i] = resolve(arg)
      if (positionals.length <= leading(argv[0] ?? "", positionals[0])) continue
      if (rootAt < 0) {
        root = arg
        rootAt = i
      }
      continue
    }
    const equals = arg.indexOf("=")
    const name = equals < 0 ? arg : arg.slice(0, equals)
    const isPath = name === "--dotenv" || CWD_PATHS.has(name)
    if (name === "--analyze" && equals < 0 && ANALYZE_MODES.includes(argv[i + 1] ?? "")) i++
    else if (isPath && equals >= 0) paths.push({ at: i, name, prefix: `${name}=` })
    else if (
      VALUE_OPTIONS.has(name) &&
      equals < 0 &&
      i + 1 < argv.length &&
      (!FLAG_FREE.has(name) || !argv[i + 1]!.startsWith("-"))
    ) {
      i++
      if (isPath) paths.push({ at: i, name, prefix: "" })
    }
  }
  // a dotenv file is named from the root, any other file from where the command was typed
  for (const { at, name, prefix } of paths) {
    const value = prefix ? argv[at]!.slice(prefix.length) : argv[at]!
    if (name === "--dotenv") result[at] = `${prefix}${resolve(root, value)}`
    else if (value && !isImport()) result[at] = `${prefix}${resolve(value)}`
  }
  if (rootAt >= 0) result[rootAt] = "."
  return { argv: result, root }
}

const sameDirectory = async (a: string, b: string) =>
  (await realpath(a).catch(() => a)) === (await realpath(b).catch(() => b))

/** The commands that run with the production config when `--prod` is given. */
const PROD_FLAG_COMMANDS = new Set(["db", "cms", "polar", "task"])

/**
 * Bun reads `.env`, `.env.<NODE_ENV>` and `.env.local` once, at process start, from the working directory, and never overrides
 * a variable that is set. `build`, `generate` and `preview` therefore run again in a child that starts with `NODE_ENV=production`
 * when they did not start with it, and every root command (also `typegen` and `info`) when the root is not the working directory,
 * with the root as the child's working directory. The child's environment leaves out the variables that the start-up read took
 * from the files in the working directory (a variable whose value still equals the file's counts as loaded from it).
 * Returns the child's exit code, or `undefined` when no child is needed.
 */
export async function reexec(argv: string[], script: string): Promise<number | undefined> {
  const command = argv[0] ?? ""
  if (!ROOT_COMMANDS.has(command) || argv.includes("--help") || argv.includes("-h")) return undefined
  const { argv: childArgv, root } = rootArgs(argv)
  const rootDir = resolve(root)
  const production = PRODUCTION_COMMANDS.has(command) || (PROD_FLAG_COMMANDS.has(command) && argv.includes("--prod"))
  const needsProduction = production && process.env.NODE_ENV !== "production"
  if (
    !(await realpath(rootDir).then(
      () => true,
      () => false,
    ))
  )
    return undefined
  if (!needsProduction && (await sameDirectory(rootDir, process.cwd()))) return undefined

  const env: Record<string, string | undefined> = { ...process.env }
  for (const [key, value] of Object.entries(await loadedFromDotenv(process.env, process.cwd()))) {
    if (env[key] === value) delete env[key]
  }
  if (production) env.NODE_ENV = "production"
  const child = Bun.spawn([process.execPath, script, ...childArgv], {
    cwd: rootDir,
    env,
    stdio: ["inherit", "inherit", "inherit"],
  })
  const forward = (signal: NodeJS.Signals) => () => child.kill(signal)
  const onInt = forward("SIGINT")
  const onTerm = forward("SIGTERM")
  process.on("SIGINT", onInt)
  process.on("SIGTERM", onTerm)
  try {
    return await child.exited
  } finally {
    process.off("SIGINT", onInt)
    process.off("SIGTERM", onTerm)
  }
}
