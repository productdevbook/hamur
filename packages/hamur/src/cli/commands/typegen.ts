import { join } from "node:path"
import { createContext } from "../../build/context.ts"
import { fetchOpenApi, isRemote, openApiCache, parseOpenApiFlag } from "../../build/typegen-openapi.ts"
import { loadConfig } from "../../config/load.ts"
import type { Command } from "../types.ts"

export const typegen: Command = {
  name: "typegen",
  summary: "Write .hamur/tsconfig.json and .hamur/types without building",
  usage: "hamur typegen [root] [--openapi <name>=<source>@<baseURL>] [--mode <name>] [--debug]",
  positional: "root",
  loadsConfig: true,
  options: { mode: { type: "string" }, debug: { type: "boolean" }, openapi: { type: "string", multiple: true } },
  async run({ root, values, debug, config, out }) {
    const flags = ((values.openapi as string[] | undefined) ?? []).map(parseOpenApiFlag)
    const flagged = {
      ...config,
      set: [
        ...(config.set ?? []),
        ...flags.map(({ name, entry }) => `typescript.openapi.${name}=${JSON.stringify(entry)}`),
      ],
    }
    const mode = values.mode as string | undefined
    const loaded = await loadConfig({ rootDir: root, mode, ...flagged })
    for (const [name, { source }] of Object.entries(loaded.typescript.openapi)) {
      if (!isRemote(source)) continue
      const file = openApiCache(loaded.buildDir, name)
      await Bun.write(file, JSON.stringify(await fetchOpenApi(name, source)))
      out.line(`Fetched ${source} to ${file}`)
    }
    const hamur = await createContext({ rootDir: root, mode, debug, ...flagged })
    try {
      out.line(`Wrote ${join(hamur.options.buildDir, "tsconfig.json")} and ${join(hamur.options.buildDir, "types")}`)
    } finally {
      await hamur.hooks.callHook("close")
    }
  },
}
