import type { ParseArgsConfig, parseArgs } from "node:util"
import type { CpuProf } from "./cpu-prof.ts"
import type { ConfigFlags } from "../config/load.ts"
import type { Output } from "./output.ts"
import { DiagnosticError } from "../shared/diagnostics/index.ts"
import type { DiagnosticText } from "../shared/diagnostics/row.ts"

export type CommandOptions = NonNullable<ParseArgsConfig["options"]>

export type OptionValues<O extends CommandOptions> = ReturnType<typeof parseArgs<{ options: O }>>["values"]

export interface CommandContext<O extends CommandOptions = CommandOptions> {
  root: string
  values: OptionValues<O>
  positionals: string[]
  debug: boolean
  /** `--config`, `--set` and `--log-level` of a command that loads the config; `{}` for any other. */
  config: ConfigFlags
  /** Set when this process runs under `bun --cpu-prof`: the processes the command starts are profiled into the same folder. */
  cpuProf?: CpuProf
  out: Output
}

/** A command as `hamur --help` lists it; its module loads when the command is run or its own help is asked for. */
export interface CommandEntry {
  name: string
  summary: string
  load(): Promise<Command>
}

export interface Command<O extends CommandOptions = CommandOptions> {
  usage: string
  positional?: string
  /** How many positionals the command takes, when more than one (`hamur db new <name> [root]`); it then reads them itself. */
  positionals?: number
  /** The words its first positional can be (`hamur module search`); they name the command in its output. */
  subcommands?: readonly string[]
  /** The app's root among the positionals when it is not the first (`hamur inspect <file> [root]`); `undefined` for `.`. */
  rootOf?(positionals: string[]): string | undefined
  options: O
  /** Takes `--config`, `--set` and `--log-level`. */
  loadsConfig?: boolean
  /** Takes `--cpu-prof` and `--cpu-prof-md` and then runs again under `bun --cpu-prof`. */
  profiles?: boolean
  run(ctx: CommandContext<O>): Promise<number | void>
}

export const defineCommand = <O extends CommandOptions>(command: Command<O>): Command<O> => command

export class CliError<Text extends DiagnosticText = DiagnosticText> extends DiagnosticError<Text> {}
