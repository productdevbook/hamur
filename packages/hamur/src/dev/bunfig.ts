import { realpathSync } from "node:fs"
import { mkdir, rename } from "node:fs/promises"
import { dirname, isAbsolute, join, resolve } from "node:path"
import { CSS_TARGET } from "../build/css-targets.ts"

const BRIDGE = join(import.meta.dir, "bridge.ts")
/** The header of `[serve.static]` or of a table below it. */
const SERVE_STATIC = /^\s*\[\[?\s*(?:serve|"serve"|'serve')\s*\.\s*(?:static|"static"|'static')\s*[.\]]/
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

/** What the dev bunfig keeps of the app's, up to the `[serve.static]` table it writes. */
const keptPart = (appBunfig: string | undefined): string => {
  const rest = appBunfig ? withoutServeStatic(appBunfig) : ""
  return `${rest ? `${rest}\n\n` : ""}[serve.static]\n`
}

/** The app's `bunfig.toml` with the bridge plugin first under `[serve.static] plugins`, `build.define` under `define` and the build's browsers as `cssTarget`. */
export function renderDevBunfig(
  appBunfig: string | undefined,
  appDir: string,
  define: Record<string, string> = {},
): string {
  const parsed = appBunfig ? Bun.TOML.parse(appBunfig) : undefined
  const table = Object.entries(serveStatic(parsed, appDir, define)).map(([key, value]) => `${key} = ${toToml(value)}`)
  return `${keptPart(appBunfig)}${table.join("\n")}\n`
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

async function textOf(file: string): Promise<string | undefined> {
  const source = Bun.file(file)
  return (await source.exists()) ? source.text() : undefined
}

export const devBunfigFile = (buildDir: string): string => join(buildDir, "dev", "bunfig.toml")

/** A dev bunfig on disk: its path and the text it holds. */
export interface DevBunfig {
  file: string
  text: string
}

/** The bunfig a last `hamur dev` left in the default `buildDir`, unless the app's `bunfig.toml` changed since. */
export async function keptDevBunfig(rootDir: string): Promise<DevBunfig | undefined> {
  const file = devBunfigFile(join(rootDir, ".hamur"))
  const text = await textOf(file)
  return text?.startsWith(keptPart(await textOf(join(rootDir, "bunfig.toml")))) ? { file, text } : undefined
}

/** The text of the dev bunfig for `rootDir`'s own `bunfig.toml`. */
export const devBunfigText = async (rootDir: string, define?: Record<string, string>): Promise<string> =>
  renderDevBunfig(await textOf(join(rootDir, "bunfig.toml")), rootDir, define)

/** Writes a dev bunfig whole or not at all; `false` when the file already held the text. */
export async function saveDevBunfig({ file, text }: DevBunfig): Promise<boolean> {
  if ((await textOf(file)) === text) return false
  await mkdir(dirname(file), { recursive: true })
  const temporary = `${file}.${process.pid}.tmp`
  await Bun.write(temporary, text)
  await rename(temporary, file)
  return true
}

/** Writes `<devDir>/bunfig.toml`; `changed` is false when the file already held the same text. */
export async function writeDevBunfig(
  rootDir: string,
  devDir: string,
  define: Record<string, string> = {},
): Promise<{ file: string; changed: boolean }> {
  const file = join(devDir, "bunfig.toml")
  return { file, changed: await saveDevBunfig({ file, text: await devBunfigText(rootDir, define) }) }
}
