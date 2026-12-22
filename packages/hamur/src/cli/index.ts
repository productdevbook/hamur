import { join, resolve } from "node:path"
import { parseArgs } from "node:util"
import pkg from "../../package.json" with { type: "json" }
import { CPU_PROF_ENV, cpuProfOf, runProfiled } from "./cpu-prof.ts"
import { buildLogger, isLogLevel, LOG_LEVELS, setBuildLogLevel } from "../log/index.ts"
import { loadRows, toDiagnostic } from "./diagnostic.ts"
import { createOutput, processIo, type CommandOutput, type Io } from "./output.ts"
import { chooseFormat, detectReader, isOutputFormat, OUTPUT_FORMATS } from "./reader.ts"
import { findCommand, commands } from "./registry.ts"
import { CliError, type Command, type CommandEntry } from "./types.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

export type { Io } from "./output.ts"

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
    `  --format <${OUTPUT_FORMATS.join("|")}>`,
    "               How every command writes its output; HAMUR_FORMAT sets it too",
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

const FORMAT_HELP = [
  "",
  "Output:",
  `  --format <${OUTPUT_FORMATS.join("|")}>`,
  "                         how the command writes its output; the HAMUR_FORMAT variable sets it too",
]

function commandHelp(summary: string, command: Command): string {
  return [
    summary,
    "",
    `Usage: ${command.usage}`,
    ...(command.loadsConfig ? CONFIG_HELP : []),
    ...(command.profiles ? PROFILE_HELP : []),
    ...FORMAT_HELP,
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
      if (bare || arg === flag + "=") throw new CliError("HAMUR_E0067", diagnostic("HAMUR_E0067", { flag }))
    }
  })
}

const beforeDashes = (argv: string[]) => (argv.includes("--") ? argv.slice(0, argv.indexOf("--")) : argv)

/** `--format <f>` and `--format=<f>` anywhere before `--`, removed; the last one wins. */
function takeFormat(argv: string[]): { rest: string[]; value?: string; missing: boolean } {
  const rest: string[] = []
  let value: string | undefined
  let missing = false
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index]!
    if (arg === "--") {
      rest.push(...argv.slice(index))
      break
    }
    if (arg === "--format") {
      const next = argv[index + 1]
      missing = next === undefined || next.startsWith("-")
      value = missing ? undefined : next
      if (!missing) index++
    } else if (arg.startsWith("--format=")) {
      value = arg.slice("--format=".length) || undefined
      missing = value === undefined
    } else rest.push(arg)
  }
  return value === undefined ? { rest, missing } : { rest, value, missing }
}

/** The `parseArgs` errors with a code: the flag named in the message, else the message itself. */
function parseError(error: unknown, argv: string[], name: string, command: Command): unknown {
  const code = (error as { code?: unknown } | null)?.code
  const message = error instanceof Error ? error.message : String(error)
  const quoted = /'([^']*)'/.exec(message)?.[1] ?? ""
  const flag = /--[\w-]+/.exec(quoted)?.[0] ?? quoted.split(/[\s,]/)[0] ?? quoted
  if (code === "ERR_PARSE_ARGS_UNKNOWN_OPTION")
    return new CliError(
      "HAMUR_E0234",
      diagnostic("HAMUR_E0234", {
        flag,
        scope: ` for hamur ${name}`,
        help: `${name} --help for its flags`,
      }),
    )
  if (code === "ERR_PARSE_ARGS_INVALID_OPTION_VALUE") {
    const key = flag.replace(/^-+/, "")
    const option = command.options[key] ?? Object.values(command.options).find((entry) => entry.short === key)
    if (option?.type === "string") return new CliError("HAMUR_E0067", diagnostic("HAMUR_E0067", { flag }))
    const given = argv.find((arg) => arg.startsWith(`${flag}=`))
    return new CliError(
      "HAMUR_E0235",
      diagnostic("HAMUR_E0235", {
        flag,
        value: JSON.stringify(given === undefined ? "" : given.slice(flag.length + 1)),
      }),
    )
  }
  if (code === "ERR_PARSE_ARGS_UNEXPECTED_POSITIONAL")
    return new CliError("HAMUR_E0068", diagnostic("HAMUR_E0068", { argument: quoted || message }))
  return error
}

async function runCommand(name: string, command: Command, given: string[], out: CommandOutput): Promise<number> {
  let argv = given
  if (command.options.host) argv = bareHost(argv)
  if (command.options.inspect) argv = bareInspect(argv)
  if (command.options.analyze) argv = bareAnalyze(argv)
  if (command.options.open?.type === "string") argv = bareOpen(argv)
  // Read once and removed, so a process the command starts (an SSR process, a task, a nested `hamur build --cpu-prof`) never inherits it.
  const profiled = cpuProfOf()
  delete process.env[CPU_PROF_ENV]
  const previousLevel = buildLogger().level
  let rootDir: string | undefined
  try {
    checkValues(argv, [
      ...(command.options.mode ? ["--mode"] : []),
      ...(command.loadsConfig ? ["--config", "--set", "--log-level"] : []),
    ])
    let parsed: ReturnType<typeof parseArgs>
    try {
      parsed = parseArgs({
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
    } catch (error) {
      throw parseError(error, argv, name, command)
    }
    const { values, positionals } = parsed
    const debug = values.debug === true
    const sub =
      positionals[0] !== undefined && command.subcommands?.includes(positionals[0]) ? positionals[0] : undefined
    rootDir = resolve(commandRoot(command, positionals))
    out.found(sub === undefined ? name : `${name} ${sub}`, rootDir)
    const most = command.positionals ?? 1
    if (positionals.length > most)
      throw new CliError("HAMUR_E0068", diagnostic("HAMUR_E0068", { argument: positionals[most]! }))
    const root = positionals[0] ?? "."
    const named = values as Record<string, unknown>
    const logLevel = named["log-level"] as string | undefined
    if (logLevel !== undefined && !isLogLevel(logLevel))
      throw new CliError("HAMUR_E0069", diagnostic("HAMUR_E0069", { LEVELS, logLevel: JSON.stringify(logLevel) }))
    if (logLevel !== undefined) setBuildLogLevel(logLevel)
    else if (debug && !buildLogger().enabled("debug")) setBuildLogLevel("debug")
    const config = command.loadsConfig
      ? {
          configFile: named.config as string | undefined,
          set: named.set as string[] | undefined,
          logLevel,
          debug,
          command: name,
        }
      : {}
    const markdown = named["cpu-prof-md"] === true
    if (command.profiles && (named["cpu-prof"] === true || markdown) && profiled === undefined) {
      const { loadConfig } = await import("../config/load.ts")
      const loaded = await loadConfig({
        rootDir: root,
        dev: name === "dev",
        dotenv: named.dotenv as string | undefined,
        mode: named.mode as string | undefined,
        ...config,
      })
      out.handOff()
      return await runProfiled(
        [name, ...given, "--format", out.format],
        { dir: join(loaded.buildDir, "profiles"), md: markdown },
        loaded.rootDir,
      )
    }
    const result = await command.run({
      root,
      values,
      positionals,
      debug,
      config,
      ...(command.profiles && profiled ? { cpuProf: profiled } : {}),
      out,
    })
    await loadRows(out.codes(), rootDir)
    return result ?? 0
  } catch (error) {
    if (rootDir !== undefined) {
      const code = toDiagnostic(error, rootDir).code
      await loadRows(code === undefined ? out.codes() : [...out.codes(), code], rootDir)
    }
    throw error
  } finally {
    setBuildLogLevel(previousLevel)
  }
}

/** The app's root among a command's positionals: its `rootOf`, else the first, `.` when none is given. */
export const commandRoot = (command: Command, positionals: string[]): string =>
  (command.rootOf ? command.rootOf(positionals) : positionals[0]) ?? "."

const REPORT_NOTE = new Set(["build", "generate"])

async function dispatch(
  first: string | undefined,
  entry: CommandEntry | undefined,
  rest: string[],
  format: ReturnType<typeof takeFormat>,
  out: CommandOutput,
): Promise<number> {
  if (format.missing) throw new CliError("HAMUR_E0067", diagnostic("HAMUR_E0067", { flag: "--format" }))
  if (format.value !== undefined && !isOutputFormat(format.value))
    throw new CliError(
      "HAMUR_E0236",
      diagnostic("HAMUR_E0236", { formats: OUTPUT_FORMATS.join(", "), value: JSON.stringify(format.value) }),
    )
  if (!entry) {
    if (first?.startsWith("-"))
      throw new CliError("HAMUR_E0234", diagnostic("HAMUR_E0234", { flag: first, scope: "", help: "--help" }))
    if (first === "seo") throw new CliError("HAMUR_E0283", diagnostic("HAMUR_E0283", {}))
    throw new CliError("HAMUR_E0233", diagnostic("HAMUR_E0233", { name: JSON.stringify(first) }))
  }
  if (beforeDashes(rest).some((arg) => arg === "--json" || arg.startsWith("--json=")))
    throw new CliError(
      "HAMUR_E0238",
      diagnostic("HAMUR_E0238", {
        note: REPORT_NOTE.has(entry.name) ? "; every build writes .output/report.json" : "",
      }),
    )
  return runCommand(entry.name, await entry.load(), rest, out)
}

/** Runs one `hamur` invocation; without `io`, on the process's streams, with its terminal for prompts. */
export async function run(argv: string[], io?: Io): Promise<number> {
  const streams = io ?? processIo()
  const format = takeFormat(argv)
  const [first, ...rest] = format.rest
  if ((first === undefined && !format.missing) || first === "--help" || first === "-h") {
    streams.out(globalHelp())
    return 0
  }
  if (first === "--version" || first === "-v") {
    streams.out(pkg.version)
    return 0
  }
  const entry = first === undefined ? undefined : findCommand(first)
  const env = streams.env ?? {}
  const detection = detectReader({
    env,
    stdin: streams.stdin ?? {},
    stdout: streams.stdout ?? {},
    stderr: streams.stderr ?? {},
  })
  const chosen = chooseFormat(format.value, env, detection)
  const out = createOutput({
    argv: format.rest,
    ...(entry ? { command: entry.name } : {}),
    io: streams,
    detection,
    format: chosen.format,
    ...(io === undefined ? { prompts: { input: process.stdin, output: process.stdout } } : {}),
  })
  let code: number
  try {
    if (entry && beforeDashes(rest).includes("--help")) {
      const help = commandHelp(entry.summary, await entry.load())
      out.handOff()
      streams.out(help)
      return out.end(0)
    }
    if (chosen.warning !== undefined) buildLogger("hamur").warn(chosen.warning)
    code = await dispatch(first, entry, rest, format, out)
  } catch (error) {
    code = out.fail(error)
  }
  return out.end(code)
}
