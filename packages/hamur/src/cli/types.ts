import type { ParseArgsConfig } from "node:util"
import type { CpuProf } from "./cpu-prof.ts"
import type { ConfigFlags } from "../config/load.ts"
import { DiagnosticError } from "../shared/diagnostics.ts"

export interface CommandContext {
  root: string
  values: Record<string, string | boolean | undefined>
  positionals: string[]
  debug: boolean
  /** `--config`, `--set` and `--log-level` of a command that loads the config; `{}` for any other. */
  config: ConfigFlags
  /** Set when this process runs under `bun --cpu-prof`: the processes the command starts are profiled into the same folder. */
  cpuProf?: CpuProf
  out: (line: string) => void
}

export interface Command {
  name: string
  summary: string
  usage: string
  positional?: string
  /** How many positionals the command takes, when more than one (`hamur db new <name> [root]`); it then reads them itself. */
  positionals?: number
  options: NonNullable<ParseArgsConfig["options"]>
  /** Takes `--config`, `--set` and `--log-level`. */
  loadsConfig?: boolean
  /** Takes `--cpu-prof` and `--cpu-prof-md` and then runs again under `bun --cpu-prof`. */
  profiles?: boolean
  run(ctx: CommandContext): Promise<number | void>
}

export class CliError extends DiagnosticError {}
