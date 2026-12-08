import { readdir } from "node:fs/promises"
import { join, relative } from "node:path"
import { NO_IGNORE, type Ignore } from "./ignore.ts"
import { ScanError } from "./pages.ts"
import type { AppPlugin } from "./types.ts"
import { slashPath } from "../shared/slash-path.ts"

const FILE = /^(.+?)(\.server|\.client)?\.(ts|js|mjs)$/
const NUMBERED = /^\d+\.(.+\.(?:ts|js|mjs))$/
const IGNORED_FILE = /\.(test|spec)\.[^/]+$|\.d\.ts$/

export interface ScanPluginsOptions {
  pluginsDir: string
  ignore?: Ignore
  /** Paths in the error are relative to it. */
  rootDir?: string
}

/** App plugin files: `app/plugins/<name>[.server|.client].ts`, in file name order; a number prefix fails. */
export async function scanPlugins({
  pluginsDir,
  ignore = NO_IGNORE,
  rootDir,
}: ScanPluginsOptions): Promise<AppPlugin[]> {
  let entries
  try {
    entries = await readdir(pluginsDir, { withFileTypes: true })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return []
    throw error
  }
  return entries
    .filter(
      (entry) =>
        entry.isFile() &&
        !entry.name.startsWith(ignore.prefix) &&
        !entry.name.startsWith(".") &&
        !IGNORED_FILE.test(entry.name) &&
        !ignore.ignored(join(pluginsDir, entry.name)),
    )
    .map((entry) => entry.name)
    .sort()
    .flatMap((file) => {
      const numbered = NUMBERED.exec(file)
      if (numbered)
        throw new ScanError(
          "HAMUR_E1247",
          `a plugin is ordered by order or dependsOn in definePlugin, not by a number in its file name; rename it ${numbered[1]}`,
          { at: slashPath(rootDir ? relative(rootDir, join(pluginsDir, file)) : join(pluginsDir, file)) },
        )
      const match = FILE.exec(file)
      if (!match) return []
      const plugin: AppPlugin = { src: join(pluginsDir, file) }
      if (match[2]) plugin.mode = match[2] === ".server" ? "server" : "client"
      return [plugin]
    })
}

/** The plugins of one side, `mode: "all"` and no mode counting for both. */
export function pluginsFor(plugins: AppPlugin[], target: "client" | "server"): AppPlugin[] {
  return plugins.filter((plugin) => !plugin.mode || plugin.mode === "all" || plugin.mode === target)
}

/** `analytics.client.ts` → `analytics`. */
export function pluginName(src: string): string {
  const file = src.slice(Math.max(src.lastIndexOf("/"), src.lastIndexOf("\\")) + 1)
  return FILE.exec(file)?.[1] ?? file
}
