import { basename, dirname, isAbsolute, resolve } from "node:path"
import { ConfigError } from "./errors.ts"
import { archiveDisplay, isArchiveSpec } from "../shared/archive-fetch.ts"
import type { HamurConfig, Layer } from "./types.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

/** What `#server/<name>` calls the layer. */
export const layerName = (layer: Layer): string => layer.name ?? basename(layer.rootDir)

const LAYER_ONLY = [
  "name",
  "extends",
  "modules",
  "rootDir",
  "srcDir",
  "serverDir",
  "publicDir",
  "buildDir",
  "outputDir",
  "cacheDir",
] as const

export interface LoadedLayer {
  layer: Layer
  config: HamurConfig
}

export type ReadConfig = (rootDir: string) => Promise<HamurConfig>

function layerRoot(entry: string, from: string): string {
  if (entry.startsWith(".") || isAbsolute(entry)) return resolve(from, entry)
  try {
    return dirname(Bun.resolveSync(`${entry}/package.json`, from))
  } catch {
    throw new ConfigError("HAMUR_E0003", diagnostic("HAMUR_E0003", { entry, from }))
  }
}

/** The entry as a string; a remote or `[entry, options]` entry was removed. */
function entryOf(item: unknown, index: number): string {
  if (typeof item !== "string") {
    throw new ConfigError(
      "HAMUR_E0222",
      Array.isArray(item)
        ? `extends[${index}] takes a path or a package name; [entry, options] was removed`
        : `extends[${index}] takes a path or a package name`,
    )
  }
  if (isArchiveSpec(item)) {
    const display = archiveDisplay(item)
    throw new ConfigError(
      "HAMUR_E0221",
      `extends[${index}] "${display}" is a remote layer, which was removed; add it as a dependency (bun add ${display}) and extend its package name`,
    )
  }
  return item
}

/**
 * The layers of `config.extends`, depth first (a layer's own `extends` follow it), highest priority
 * first; each layer is loaded once.
 */
export async function loadLayers(
  config: HamurConfig,
  rootDir: string,
  read: ReadConfig,
  seen = new Set<string>([rootDir]),
): Promise<LoadedLayer[]> {
  const layers: LoadedLayer[] = []
  for (const [index, item] of (config.extends ?? []).entries()) {
    const root = layerRoot(entryOf(item, index), rootDir)
    if (seen.has(root)) continue
    seen.add(root)
    const own = await read(root)
    const layer: Layer = {
      ...(own.name !== undefined ? { name: own.name } : {}),
      rootDir: root,
      srcDir: resolve(root, own.srcDir ?? "app"),
      serverDir: resolve(root, own.serverDir ?? "server"),
      publicDir: resolve(root, own.publicDir ?? "public"),
      modules: own.modules ?? [],
    }
    const shared: HamurConfig = { ...own }
    for (const key of LAYER_ONLY) delete shared[key]
    layers.push({ layer, config: shared }, ...(await loadLayers(own, root, read, seen)))
  }
  return layers
}
