import { createContext } from "../../build/context.ts"
import { loadConfig } from "../../config/load.ts"
import { assertCheckerInstalled, report, typecheck as check } from "../typecheck.ts"
import type { Command } from "../types.ts"

export const typecheck: Command = {
  name: "typecheck",
  summary: "Write the types, then run the app's own type checker",
  usage: "hamur typecheck [root] [--mode <name>] [--debug]",
  positional: "root",
  loadsConfig: true,
  options: { mode: { type: "string" }, debug: { type: "boolean" } },
  async run({ root, values, debug, config, out }) {
    await assertCheckerInstalled(
      root,
      (await loadConfig({ rootDir: root, mode: values.mode as string | undefined, ...config })).framework,
    )
    const hamur = await createContext({ rootDir: root, mode: values.mode as string | undefined, debug, ...config })
    try {
      return report(await check(hamur), out.line)
    } finally {
      await hamur.hooks.callHook("close")
    }
  },
}
