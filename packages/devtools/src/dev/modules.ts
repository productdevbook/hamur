import { existsSync, readFileSync } from "node:fs"
import { dirname, isAbsolute, join, relative } from "node:path"
import type { AppPluginInfo, InstalledModule, Redactor } from "hamur/kit"
import { serialize } from "./config.ts"

/** `api/modules`: one configured module; `options` as its `setup` received them, with every key the redactor matches `"[redacted]"`. */
export interface ModuleRow {
  name: string
  version: string | null
  configKey: string | null
  options: unknown
}

/** `api/plugins`: the app plugins with their file, and the server plugins `defineServer` lists with theirs. */
export interface PluginsAnswer {
  app: Array<{ name: string; file: string; mode: AppPluginInfo["mode"]; order: number }>
  server: Array<{ file: string; module?: string }>
}

/** The `version` of the nearest `package.json` above `file`, looking no higher than the app's own folder, whose version is not a module's. */
export function moduleVersion(file: string | undefined, rootDir: string): string | null {
  if (!file) return null
  for (let dir = dirname(file); dir !== rootDir && dir !== dirname(dir); dir = dirname(dir)) {
    const manifest = join(dir, "package.json")
    if (!existsSync(manifest)) continue
    try {
      const version = (JSON.parse(readFileSync(manifest, "utf8")) as { version?: unknown }).version
      if (typeof version === "string") return version
    } catch {}
  }
  return null
}

export function modulesAnswer(modules: readonly InstalledModule[], rootDir: string, redactor: Redactor): ModuleRow[] {
  return modules.map((module) => ({
    name: module.name,
    version: moduleVersion(module.file, rootDir),
    configKey: module.configKey ?? null,
    options: serialize(module.options, redactor),
  }))
}

const shown = (file: string, rootDir: string): string => {
  const path = relative(rootDir, file)
  return isAbsolute(file) && !path.startsWith("..") && !isAbsolute(path) ? path.split("\\").join("/") : file
}

export function pluginsAnswer(
  app: readonly AppPluginInfo[],
  server: ReadonlyArray<{ file: string; module?: string }>,
  rootDir: string,
): PluginsAnswer {
  return {
    app: app.map(({ name, file, mode, order }) => ({ name, file: shown(file, rootDir), mode, order })),
    server: server.map(({ file, module }) => ({
      file: shown(file, rootDir),
      ...(module === undefined ? {} : { module }),
    })),
  }
}
