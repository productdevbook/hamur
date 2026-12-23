import { createContext } from "../../build/context.ts"
import { CliError, defineCommand } from "../types.ts"
import { diagnostic } from "../../shared/diagnostics/index.ts"

const SUBCOMMANDS = ["check", "sync"]
const NEEDS = () => diagnostic("HAMUR_E0102", { command: "polar", package: "@hamur/polar" })

type RunPolarCommand = (
  args: { command: string; all?: boolean; out(line: string): void },
  hamur: unknown,
) => Promise<number>

/** The module's command; the core resolves the context and hands it to `runPolarCommand` of `@hamur/polar/cli`. */
export const polar = defineCommand({
  usage: "hamur polar <check|sync> [root] [--all] [--prod] [--mode <name>] [--debug]",
  positional: "root",
  positionals: 2,
  subcommands: SUBCOMMANDS,
  rootOf: (positionals) => positionals[1],
  loadsConfig: true,
  options: { all: { type: "boolean" }, prod: { type: "boolean" }, mode: { type: "string" } },
  async run({ positionals, values, debug, config, out }) {
    const [command = "", ...rest] = positionals
    if (!SUBCOMMANDS.includes(command))
      throw new CliError(
        "HAMUR_E0073",
        diagnostic("HAMUR_E0073", { group: "polar", sub: command ? ` ${command}` : "", commands: "check or sync" }),
      )
    if (rest.length > 1) throw new CliError("HAMUR_E0068", diagnostic("HAMUR_E0068", { argument: rest[1]! }))
    const prod = values.prod === true
    const hamur = await createContext({
      rootDir: rest[0] ?? ".",
      dev: !prod,
      mode: values.mode ?? (prod ? "production" : undefined),
      debug,
      ...config,
    })
    try {
      let entry: string
      try {
        entry = Bun.resolveSync("@hamur/polar/cli", hamur.options.rootDir)
      } catch {
        throw new CliError("HAMUR_E0102", NEEDS())
      }
      const { runPolarCommand } = (await import(entry)) as { runPolarCommand: RunPolarCommand }
      return await runPolarCommand({ command, ...(values.all === true ? { all: true } : {}), out: out.line }, hamur)
    } finally {
      await hamur.hooks.callHook("close")
    }
  },
})
