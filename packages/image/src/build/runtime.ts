import { createHash } from "node:crypto"
import { readdir } from "node:fs/promises"
import { join, relative, sep } from "node:path"
import {
  addTemplate,
  createResolver,
  diagnostic,
  DiagnosticError,
  readImageMeta,
  useLogger,
  type HamurContext,
} from "hamur/kit"
import type { ImageRuntimeOptions, ImageSources, ImageBuildOptions } from "../types.ts"
import { blobStoresOf } from "./blob-store.ts"
import { blobsUntransformed } from "./endpoint.ts"
import { ASSETS_DIR } from "../runtime/source.ts"
import { HAMUR_W6006 } from "../diagnostics/HAMUR_W6006.ts"
import { HAMUR_W6007 } from "../diagnostics/HAMUR_W6007.ts"

const IMAGE_FILE = /\.(png|jpe?g|gif|webp|avif|svg)$/i

export const normalizedBase = (baseURL: string): string => `${baseURL.replace(/\/+$/, "")}/`

/** `app.buildAssetsDir` as the path below `baseURL` ending in `/`, `""` for the root. */
export const assetsDirOf = (buildAssetsDir: string): string => {
  const dir = buildAssetsDir.replace(/^\/+|\/+$/g, "")
  return dir ? `${dir}/` : ""
}

/** The names `#hamur/image/providers` imports: the default provider, the keys of `providers`, the presets' providers and `none`. */
export function providerNames(options: ImageBuildOptions): string[] {
  const names = new Set<string>(["none", options.provider, ...Object.keys(options.providers)])
  for (const preset of Object.values(options.presets)) if (preset.provider !== undefined) names.add(preset.provider)
  return [...names]
}

/** One entry per image file below the source dirs; the first dir that holds a path wins. A file whose header cannot be read, or whose path holds `:` (the separator of a storage key), is left out with one `warn`. */
export async function readSources(dirs: string[], warn: (message: string) => void = () => {}): Promise<ImageSources> {
  const sources: ImageSources = {}
  for (const dir of dirs) {
    const entries = await readdir(dir, { recursive: true, withFileTypes: true }).catch(() => [])
    for (const entry of entries
      .filter((item) => item.isFile() && IMAGE_FILE.test(item.name))
      .sort((a, b) => join(a.parentPath, a.name).localeCompare(join(b.parentPath, b.name)))) {
      const file = join(entry.parentPath, entry.name)
      const key = `/${relative(dir, file).split(sep).join("/")}`
      if (Object.hasOwn(sources, key)) continue
      if (key.includes(":")) {
        warn(`[image] ${diagnostic(HAMUR_W6007, { key, reason: 'a path with ":" cannot be a storage key' })}`)
        continue
      }
      const bytes = new Uint8Array(await Bun.file(file).arrayBuffer())
      let meta: ReturnType<typeof readImageMeta>
      try {
        meta = readImageMeta(bytes, entry.name.slice(entry.name.lastIndexOf(".") + 1), key)
      } catch (error) {
        warn(
          `[image] ${diagnostic(HAMUR_W6007, { key, reason: error instanceof DiagnosticError ? error.text : error instanceof Error ? error.message.replace(`${key}: `, "") : String(error) })}`,
        )
        continue
      }
      const v = createHash("sha256").update(bytes).digest("hex").slice(0, 8)
      sources[key] = meta.animated
        ? [meta.width, meta.height, meta.format, v, true]
        : [meta.width, meta.height, meta.format, v]
    }
  }
  return sources
}

/** `#hamur/image/options`, `#hamur/image/providers` and `#hamur/image/sources`. */
export function setupRuntime(options: ImageBuildOptions, hamur: HamurContext): void {
  const baseURL = normalizedBase(hamur.options.app.baseURL)
  const assetsDir = assetsDirOf(hamur.options.app.buildAssetsDir)
  const r = createResolver(import.meta.url)
  const runtime: ImageRuntimeOptions = {
    baseURL,
    provider: options.provider,
    providers: Object.fromEntries(
      Object.entries(options.providers).map(([name, { file, options: own, modifiers }]) => [
        name,
        { ...(file === undefined ? {} : { file }), options: own, ...(modifiers === undefined ? {} : { modifiers }) },
      ]),
    ),
    presets: options.presets,
    screens: options.screens,
    densities: options.densities,
    widths: options.widths,
    format: options.format,
    ...(options.quality === undefined ? {} : { quality: options.quality }),
    domains: options.domains,
    alias: options.alias,
    ...(options.endpoint.path === "/_hamur/image/" ? {} : { path: options.endpoint.path.slice(1) }),
    ...(assetsDir === ASSETS_DIR ? {} : { assetsDir }),
  }
  const untransformed = (): Pick<ImageRuntimeOptions, "blobUntransformed"> => {
    const prefixes = [
      ...(options.sources.blob === undefined ? [] : [options.sources.blob.prefix]),
      ...blobStoresOf(hamur).map(({ prefix }) => prefix),
    ]
    if (!prefixes.length || !blobsUntransformed(options, hamur)) return {}
    const named = Object.entries(options.providers).flatMap(([name, entry]) =>
      entry.builtIn === "hamur" ? [name] : [],
    )
    return {
      blobUntransformed: {
        prefixes,
        providers: Object.hasOwn(options.providers, "hamur") ? named : ["hamur", ...named],
      },
    }
  }
  addTemplate({
    filename: "image/options",
    getContents: () => `export default ${JSON.stringify({ ...runtime, ...untransformed() })};\n`,
  })
  addTemplate({
    filename: "image/providers",
    getContents: (_hamur, module) => {
      const names = providerNames(options)
      const files = names.map((name) => {
        const entry = options.providers[name]
        if (entry?.file !== undefined) return r.resolve(hamur.options.rootDir, entry.file)
        return r.resolve(`../providers/${entry?.builtIn ?? name}.ts`)
      })
      const imports = files.map((file, i) => `import p${i} from ${JSON.stringify(module.importPath(file))};`)
      return `${imports.join("\n")}\nexport default {\n${names.map((name, i) => `  ${JSON.stringify(name)}: p${i},`).join("\n")}\n};\n`
    },
  })
  const warned = new Set<string>()
  const warn = (message: string) => {
    if (warned.has(message)) return
    warned.add(message)
    useLogger("image").warn(message)
  }
  addTemplate({
    filename: "image/sources",
    getContents: async () => `export default ${JSON.stringify(await readSources(options.dirs, warn))};\n`,
  })
  if (options.format.includes("avif") && options.provider === "hamur") {
    useLogger("image").warn(diagnostic(HAMUR_W6006, {}))
  }
}
