import { loadConfig } from "../../config/load.ts"
import { writeAgents } from "../agents.ts"
import { defineCommand } from "../types.ts"
import { packageManager } from "./info.ts"

export const agents = defineCommand({
  name: "agents",
  summary: "Write the agent rules block of AGENTS.md",
  usage: "hamur agents [root] [--check] [--debug]",
  positional: "root",
  loadsConfig: true,
  options: { check: { type: "boolean" }, debug: { type: "boolean" } },
  async run({ root, values, config: flags, out }) {
    const config = await loadConfig({ rootDir: root, ...flags })
    if (!config.agentRules) {
      out.line("agentRules is false; AGENTS.md is left as it is")
      return 0
    }
    const detected = (await packageManager(config.rootDir)).split(" ")[0]!
    const result = await writeAgents(config.rootDir, {
      framework: config.framework,
      manager: detected === "unknown" ? "bun" : detected,
      check: values.check === true,
    })
    out.line(result.line)
    return result.code
  },
})
