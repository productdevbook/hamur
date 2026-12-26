import { join } from "node:path"
import { createContext } from "../../build/context.ts"
import {
  fetchOpenApi,
  isRemote,
  openApiCache,
  parseOpenApiFlag,
  writeOpenApiCache,
} from "../../build/typegen-openapi.ts"
import { loadConfig } from "../../config/load.ts"
import { buildLogger } from "../../log/index.ts"
import { ScanError } from "../../scan/pages.ts"
import { defineCommand } from "../types.ts"

/** The scripts of `package.json` that a package manager runs in an install; the starters write `"postinstall": "hamur typegen"`. */
const INSTALL_SCRIPTS = new Set(["install", "postinstall", "prepare"])

/** An app moves its load files after the install of the version that has none, so that install must not fail on them. */
const waitsForFix = (error: unknown): error is ScanError =>
  error instanceof ScanError &&
  error.code === "HAMUR_E1507" &&
  INSTALL_SCRIPTS.has(process.env.npm_lifecycle_event ?? "")

export const typegen = defineCommand({
  usage: "hamur typegen [root] [--openapi <name>=<source>@<baseURL>] [--mode <name>] [--debug]",
  positional: "root",
  loadsConfig: true,
  options: { mode: { type: "string" }, debug: { type: "boolean" }, openapi: { type: "string", multiple: true } },
  async run({ root, values, debug, config, out }) {
    const flags = (values.openapi ?? []).map(parseOpenApiFlag)
    const flagged = {
      ...config,
      set: [
        ...(config.set ?? []),
        ...flags.map(({ name, entry }) => `typescript.openapi.${name}=${JSON.stringify(entry)}`),
      ],
    }
    const mode = values.mode
    const loaded = await loadConfig({ rootDir: root, mode, ...flagged })
    for (const [name, { source }] of Object.entries(loaded.typescript.openapi)) {
      if (!isRemote(source)) continue
      await writeOpenApiCache(loaded.buildDir, name, source, await fetchOpenApi(name, source))
      out.line(`Fetched ${source} to ${openApiCache(loaded.buildDir, name)}`)
    }
    const hamur = await createContext({ rootDir: root, mode, debug, ...flagged }).catch((error: unknown) => {
      if (!waitsForFix(error)) throw error
      buildLogger("hamur").warn(`No types written: ${error.message}`)
    })
    if (!hamur) return
    try {
      out.line(`Wrote ${join(hamur.options.buildDir, "tsconfig.json")} and ${join(hamur.options.buildDir, "types")}`)
    } finally {
      await hamur.hooks.callHook("close")
    }
  },
})
