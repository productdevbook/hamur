import type { JavaScriptLoader, OnLoadArgs } from "bun"
import { readFileSync } from "node:fs"

const KEY = Symbol.for("hamur.configFiles")
const registry = globalThis as typeof globalThis & { [KEY]?: true }
const FILTER = /[\\/]hamur\.config\.(ts|mts|js|mjs)$/

// Appended after the file's last line, so every line and column of the file stays where it was.
const tail = (path: string): string => {
  const file = JSON.stringify(path)
  return `import * as __hamurConfigFile from ${file}
;((value, file) => {
  const key = Symbol.for("hamur.configFile")
  if (typeof value === "function" && value[Symbol.for("hamur.config")] !== undefined && !Object.hasOwn(value, key))
    Object.defineProperty(value, key, { value: file })
})(__hamurConfigFile.default, ${file})
`
}

// A runtime whose module loader is synchronous (require(), an in-browser Bun) rejects an onLoad that returns a Promise.
function load(args: OnLoadArgs): { contents: string; loader: JavaScriptLoader } {
  const loader: JavaScriptLoader = /\.m?ts$/.test(args.path) ? "ts" : "js"
  return { contents: `${readFileSync(args.path, "utf8")}\n${tail(args.path)}`, loader }
}

/**
 * Registers, once per process, the plugin that records on the `ConfigModule` a `hamur.config.*` file default-exports the path
 * of that file, under `Symbol.for("hamur.configFile")`: the file a layer is rooted at.
 */
export function registerConfigFiles(): void {
  if (registry[KEY]) return
  registry[KEY] = true
  Bun.plugin({
    name: "hamur-config-file",
    target: "bun",
    setup(build) {
      build.onLoad({ filter: FILTER, namespace: "file" }, load)
    },
  })
}

/** Whether this process loads `hamur.config.*` files through the plugin, so every config file's record is the plugin's. */
export const configFilesRegistered = (): boolean => registry[KEY] === true

/** The path of the `hamur.config.*` file that default-exports `value`, as Bun loaded it. */
export function recordedFile(value: unknown): string | undefined {
  if (typeof value !== "function") return undefined
  const file = (value as unknown as Record<symbol, unknown>)[Symbol.for("hamur.configFile")]
  return typeof file === "string" ? file : undefined
}
