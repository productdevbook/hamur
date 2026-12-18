import { createContext } from "../../build/context.ts"
import { CliError, defineCommand } from "../types.ts"
import { diagnostic } from "../../shared/diagnostics/index.ts"

const SUBCOMMANDS = ["migrate"]
const NEEDS = {
  code: "HAMUR_E7114",
  message: "hamur cms needs @hamur/cms: bun add @hamur/cms, then add cms() to use",
} as const

type RunCmsCommand = (args: { command: string; out(line: string): void }, hamur: unknown) => Promise<number>

/** The module's command; the core resolves the context and hands it to `runCmsCommand` of `@hamur/cms/cli`. */
export const cms = defineCommand({
  name: "cms",
  summary: "Run the commands of @hamur/cms",
  usage: "hamur cms migrate [root] [--mode <name>] [--debug]",
  positional: "root",
  positionals: 2,
  subcommands: SUBCOMMANDS,
  rootOf: (positionals) => positionals[1],
  loadsConfig: true,
  options: { mode: { type: "string" } },
  async run({ positionals, values, debug, config, out }) {
    const [command = "", ...rest] = positionals
    if (!SUBCOMMANDS.includes(command))
      throw new CliError(
        "HAMUR_E0073",
        diagnostic("HAMUR_E0073", { group: "cms", sub: command ? ` ${command}` : "", commands: "migrate" }),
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
        entry = Bun.resolveSync("@hamur/cms/cli", hamur.options.rootDir)
      } catch {
        throw new CliError(NEEDS, {})
      }
      const { runCmsCommand } = (await import(entry)) as { runCmsCommand: RunCmsCommand }
      return await runCmsCommand({ command, out: out.line }, hamur)
    } finally {
      await hamur.hooks.callHook("close")
    }
  },
})
