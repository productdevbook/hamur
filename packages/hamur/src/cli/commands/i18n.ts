import { createContext } from "../../build/context.ts"
import { CliError, defineCommand } from "../types.ts"
import { diagnostic } from "../../shared/diagnostics/index.ts"

const SUBCOMMANDS = ["extract"]
const NEEDS = () => diagnostic("HAMUR_E0102", { command: "i18n", package: "@hamur/i18n" })

type RunI18nCommand = (
  args: { command: string; check?: boolean; prune?: boolean; out(line: string): void },
  hamur: unknown,
) => Promise<number>

/** The module's command; the core resolves the context and hands it to `runI18nCommand` of `@hamur/i18n/cli`. */
export const i18n = defineCommand({
  name: "i18n",
  summary: "Extract the message keys of the source into the catalogs of @hamur/i18n",
  usage: "hamur i18n extract [root] [--check] [--prune] [--mode <name>] [--debug]",
  positional: "root",
  positionals: 2,
  subcommands: SUBCOMMANDS,
  rootOf: (positionals) => positionals[1],
  loadsConfig: true,
  options: { check: { type: "boolean" }, prune: { type: "boolean" }, mode: { type: "string" } },
  async run({ positionals, values, debug, config, out }) {
    const [command = "", ...rest] = positionals
    if (!SUBCOMMANDS.includes(command))
      throw new CliError(
        "HAMUR_E0073",
        diagnostic("HAMUR_E0073", { group: "i18n", sub: command ? ` ${command}` : "", commands: "extract" }),
      )
    const hamur = await createContext({
      rootDir: rest[0] ?? ".",
      dev: true,
      mode: values.mode,
      debug,
      ...config,
    })
    try {
      let entry: string
      try {
        entry = Bun.resolveSync("@hamur/i18n/cli", hamur.options.rootDir)
      } catch {
        throw new CliError("HAMUR_E0102", NEEDS())
      }
      const { runI18nCommand } = (await import(entry)) as { runI18nCommand: RunI18nCommand }
      return await runI18nCommand(
        { command, check: values.check === true, prune: values.prune === true, out: out.line },
        hamur,
      )
    } finally {
      await hamur.hooks.callHook("close")
    }
  },
})
