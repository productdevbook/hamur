import { realpathSync } from "node:fs"
import { mkdir } from "node:fs/promises"
import { dirname, isAbsolute, join, resolve } from "node:path"
import { CSS_TARGET } from "../build/css-targets.ts"
import { targetDefines } from "../build/defines.ts"
import { loadEnv } from "../build/env.ts"
import type { ResolvedConfig } from "../config/types.ts"

const BRIDGE = join(import.meta.dir, "bridge.ts")
const SERVE_STATIC = /^\s*\[\s*serve\.static\s*\]\s*(#.*)?$/
const TABLE = /^\s*\[/

/** The path with its symlinks resolved, or as given when it does not exist. */
export function realPath(path: string): string {
  try {
    return realpathSync(path)
  } catch {
    return path
  }
}

const isBridge = (plugin: string, dir: string) => realPath(resolve(dir, plugin)) === realPath(BRIDGE)

function withoutServeStatic(text: string): string {
  const kept: string[] = []
  let skipping = false
  for (const line of text.split(/\r?\n/)) {
    if (TABLE.test(line)) skipping = SERVE_STATIC.test(line)
    if (!skipping) kept.push(line)
  }
  return kept.join("\n").trim()
}

function toToml(value: unknown): string {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return JSON.stringify(value)
  return `{ ${Object.entries(value)
    .map(([key, item]) => `${JSON.stringify(key)} = ${toToml(item)}`)
    .join(", ")} }`
}

function serveStatic(
  config: object | undefined,
  appDir: string,
  define: Record<string, string>,
): Record<string, unknown> {
  const section = (config as { serve?: { static?: Record<string, unknown> } } | undefined)?.serve?.static ?? {}
  const appPlugins = Array.isArray(section.plugins) ? (section.plugins as string[]) : []
  const plugins = appPlugins.map((plugin) =>
    plugin.startsWith(".") && !isAbsolute(plugin) ? resolve(appDir, plugin) : plugin,
  )
  const merged = { ...define, ...(section.define as Record<string, string> | undefined) }
  return {
    cssTarget: CSS_TARGET,
    ...section,
    plugins: [BRIDGE, ...plugins.filter((plugin) => !isBridge(plugin, appDir))],
    ...(Object.keys(merged).length ? { define: merged } : {}),
  }
}

/** The app's `bunfig.toml` with the bridge plugin first under `[serve.static] plugins`, `build.define` under `define` and the build's browsers as `cssTarget`. */
export function renderDevBunfig(
  appBunfig: string | undefined,
  appDir: string,
  define: Record<string, string> = {},
): string {
  const parsed = appBunfig ? Bun.TOML.parse(appBunfig) : undefined
  const rest = appBunfig ? withoutServeStatic(appBunfig) : ""
  const table = Object.entries(serveStatic(parsed, appDir, define)).map(([key, value]) => `${key} = ${toToml(value)}`)
  return `${rest ? `${rest}\n\n` : ""}[serve.static]\n${table.join("\n")}\n`
}

interface ServeStatic {
  plugins?: unknown
  define?: unknown
  cssTarget?: unknown
}

/** True when a bunfig's `[serve.static]` already loads the bridge plugin, names a `cssTarget` (Bun's default differs by version) and holds every `define` the dev bunfig would write. */
export function holdsDevConfig(text: string, dir: string, define: Record<string, string>): boolean {
  let section: ServeStatic | undefined
  try {
    section = (Bun.TOML.parse(text) as { serve?: { static?: ServeStatic } }).serve?.static
  } catch {
    return false
  }
  const plugins = Array.isArray(section?.plugins) ? section.plugins : []
  const defined = (section?.define ?? {}) as Record<string, unknown>
  return (
    section?.cssTarget !== undefined &&
    plugins.some((plugin) => typeof plugin === "string" && isBridge(plugin, dir)) &&
    Object.entries(define).every(([key, value]) => defined[key] === value)
  )
}

/** The `[serve.static] define` of the dev bunfig: what the dev client bundle inlines, read from `source` as the env. */
export async function devBunfigDefines(
  config: ResolvedConfig,
  source: Record<string, string | undefined>,
): Promise<Record<string, string>> {
  return targetDefines(config, await loadEnv(config, source), "client")
}

/** Writes `<devDir>/bunfig.toml`; `changed` is false when the file already held the same text. */
export async function writeDevBunfig(
  rootDir: string,
  devDir: string,
  define: Record<string, string> = {},
): Promise<{ file: string; changed: boolean }> {
  const source = Bun.file(join(rootDir, "bunfig.toml"))
  const appBunfig = (await source.exists()) ? await source.text() : undefined
  const file = join(devDir, "bunfig.toml")
  const text = renderDevBunfig(appBunfig, rootDir, define)
  const target = Bun.file(file)
  if ((await target.exists()) && (await target.text()) === text) return { file, changed: false }
  await mkdir(dirname(file), { recursive: true })
  await Bun.write(file, text)
  return { file, changed: true }
}
