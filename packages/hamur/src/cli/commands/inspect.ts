import { inspectModule } from "../../build/inspect.ts"
import { CliError, defineCommand } from "../types.ts"
import { diagnostic } from "../../shared/diagnostics/index.ts"

export const inspect = defineCommand({
  usage: "hamur inspect <file> [root] [--target client|server] [--debug]",
  positional: "file",
  positionals: 2,
  rootOf: (positionals) => positionals[1],
  loadsConfig: true,
  options: { target: { type: "string" } },
  async run({ positionals, values, config, out }) {
    const [file = "", root = "."] = positionals
    if (file === "") throw new CliError("HAMUR_E0103", diagnostic("HAMUR_E0103", {}))
    const target = values.target ?? "client"
    if (target !== "client" && target !== "server")
      throw new CliError("HAMUR_E0104", diagnostic("HAMUR_E0104", { target: JSON.stringify(target) }))
    const text = await inspectModule(root, file, target, config)
    if (text === undefined) throw new CliError("HAMUR_E0105", diagnostic("HAMUR_E0105", { file }))
    out.line(text)
  },
})
