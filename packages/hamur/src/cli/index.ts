import { join } from "node:path"
import { parseArgs } from "node:util"
import pkg from "../../package.json" with { type: "json" }
import { loadConfig } from "../config/load.ts"
import { CPU_PROF_ENV, cpuProfOf, runProfiled } from "./cpu-prof.ts"
import { buildLogger, isLogLevel, LOG_LEVELS, setBuildLogLevel } from "../log/index.ts"
import { findCommand, commands } from "./registry.ts"
import { CliError, type Command } from "./types.ts"

export interface Io {
  out(line: string): void
  err(line: string): void
}

const defaultIo: Io = {
  out: (line) => process.stdout.write(`${line}\n`),
  err: (line) => process.stderr.write(`${line}\n`),
}

function globalHelp(): string {
  const width = Math.max(...commands.map((c) => c.name.length))
  return [
    "Usage: hamur <command> [options]",
    "",
    "Commands:",
    ...commands.map((c) => `  ${c.name.padEnd(width)}  ${c.summary}`),
    "",
    "Options:",
    "  --help       Show help (also per command)",
    "  --version    Show the core version",
    "",
    "Run `hamur <command> --help` for the flags of a command.",
  ].join("\n")
}

const CONFIG_HELP = [
  "",
  "Options of every command that loads the config:",
  "  --config <file>        load <file>, from the root, instead of hamur.config.*",
  "  --set <key>=<value>    set one config key over the config file (repeatable)",
  "  --log-level <level>    trace, debug, info, warn, error, fatal or silent",
]

const PROFILE_HELP = [
  "",
  "Profiling:",
  "  --cpu-prof             write a .cpuprofile of the command into <buildDir>/profiles/",
  "  --cpu-prof-md          also write the markdown form beside it",
]

function commandHelp(command: Command): string {
  return [
    `${command.summary}`,
    "",
    `Usage: ${command.usage}`,
    ...(command.loadsConfig ? CONFIG_HELP : []),
    ...(command.profiles ? PROFILE_HELP : []),
  ].join("\n")
}

/** The options every command that loads the config takes. */
const CONFIG_OPTIONS = {
  config: { type: "string" },
  set: { type: "string", multiple: true },
  "log-level": { type: "string" },
} as const
/** The options of every command that can run under `bun --cpu-prof`. */
const PROFILE_OPTIONS = { "cpu-prof": { type: "boolean" }, "cpu-prof-md": { type: "boolean" } } as const
const LEVELS = [...Object.keys(LOG_LEVELS), "silent"].map((level) => JSON.stringify(level)).join(", ")

/** A bare `--host` (last, or before another flag) means every interface. */
function bareHost(argv: string[]): string[] {
  return argv.map((arg, index) =>
    arg === "--host" && (index === argv.length - 1 || argv[index + 1]!.startsWith("-")) ? "--host=0.0.0.0" : arg,
  )
}

const DEFAULT_INSPECT = "127.0.0.1:9229"

/** A bare `--inspect` or `--inspect-brk` listens on 127.0.0.1:9229; as with Bun, a value is written after `=` only. */
function bareInspect(argv: string[]): string[] {
  return argv.map((arg) => (arg === "--inspect" || arg === "--inspect-brk" ? arg + "=" + DEFAULT_INSPECT : arg))
}

/** A bare `--open` is `--open=/`; its path is never taken from the next argument, which may be the root. */
function bareOpen(argv: string[]): string[] {
  return argv.map((arg) => (arg === "--open" ? "--open=/" : arg))
}

const ANALYZE_MODES = ["text", "html", "json", "pdf"]

/** A bare `--analyze` is the text report; a mode follows as `--analyze=html` or `--analyze html`. */
function bareAnalyze(argv: string[]): string[] {
  return argv.map((arg, index) =>
    arg === "--analyze" && !ANALYZE_MODES.includes(argv[index + 1] ?? "") ? "--analyze=text" : arg,
  )
}

/** A value option last, before another flag, or written `--x=` has no value. */
function checkValues(argv: string[], flags: string[]): void {
  argv.forEach((arg, index) => {
    for (const flag of flags) {
      const bare = arg === flag && (index === argv.length - 1 || argv[index + 1]!.startsWith("-"))
      if (bare || arg === flag + "=") throw new CliError("HAMUR_E0067", flag + " needs a value")
    }
  })
}

async function runCommand(command: Command, given: string[], io: Io): Promise<number> {
  let argv = given
  if (command.options.host) argv = bareHost(argv)
  if (command.options.inspect) argv = bareInspect(argv)
  if (command.options.analyze) argv = bareAnalyze(argv)
  if (command.options.open?.type === "string") argv = bareOpen(argv)
  let debug = argv.includes("--debug")
  // Read once and removed, so a process the command starts (an SSR process, a task, a nested `hamur build --cpu-prof`) never inherits it.
  const profiled = cpuProfOf()
  delete process.env[CPU_PROF_ENV]
  const previousLevel = buildLogger().level
  try {
    checkValues(argv, [
      ...(command.options.mode ? ["--mode"] : []),
      ...(command.loadsConfig ? ["--config", "--set", "--log-level"] : []),
    ])
    const { values, positionals } = parseArgs({
      args: argv,
      options: {
        help: { type: "boolean" },
        debug: { type: "boolean" },
        ...(command.loadsConfig ? CONFIG_OPTIONS : {}),
        ...(command.profiles ? PROFILE_OPTIONS : {}),
        ...command.options,
      },
      allowPositionals: command.positional !== undefined,
      strict: true,
    })
    debug = values.debug === true
    if (values.help) {
      io.out(commandHelp(command))
      return 0
    }
    const most = command.positionals ?? 1
    if (positionals.length > most) throw new CliError("HAMUR_E0068", `Unexpected argument: ${positionals[most]}`)
    const root = positionals[0] ?? "."
    const named = values as Record<string, unknown>
    const logLevel = named["log-level"] as string | undefined
    if (logLevel !== undefined && !isLogLevel(logLevel))
      throw new CliError(
        "HAMUR_E0069",
        "--log-level must be one of " + LEVELS + " (got " + JSON.stringify(logLevel) + ")",
      )
    if (logLevel !== undefined) setBuildLogLevel(logLevel)
    else if (debug && !buildLogger().enabled("debug")) setBuildLogLevel("debug")
    const config = command.loadsConfig
      ? { configFile: named.config as string | undefined, set: named.set as string[] | undefined, logLevel, debug }
      : {}
    const markdown = named["cpu-prof-md"] === true
    if (command.profiles && (named["cpu-prof"] === true || markdown) && profiled === undefined) {
      const loaded = await loadConfig({
        rootDir: root,
        dev: command.name === "dev",
        dotenv: named.dotenv as string | undefined,
        mode: named.mode as string | undefined,
        ...config,
      })
      return await runProfiled(
        [command.name, ...given],
        { dir: join(loaded.buildDir, "profiles"), md: markdown },
        loaded.rootDir,
      )
    }
    const result = await command.run({
      root,
      values: values as Record<string, string | boolean | undefined>,
      positionals,
      debug,
      config,
      ...(command.profiles && profiled ? { cpuProf: profiled } : {}),
      out: io.out,
    })
    return result ?? 0
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    io.err(`error: ${message}`)
    if (debug && error instanceof Error && error.stack) io.err(error.stack)
    return 1
  } finally {
    setBuildLogLevel(previousLevel)
  }
}

export async function run(argv: string[], io: Io = defaultIo): Promise<number> {
  const [first, ...rest] = argv
  if (first === undefined || first === "--help" || first === "-h") {
    io.out(globalHelp())
    return 0
  }
  if (first === "--version" || first === "-v") {
    io.out(pkg.version)
    return 0
  }
  const command = findCommand(first)
  if (!command) {
    io.err(first.startsWith("-") ? `error: Unknown option: ${first}` : `error: Unknown command: ${first}`)
    io.err("Run `hamur --help` for the list of commands.")
    return 1
  }
  return runCommand(command, rest, io)
}
