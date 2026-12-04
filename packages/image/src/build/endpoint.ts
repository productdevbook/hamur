import {
  addServer,
  addServerAssets,
  addTemplate,
  createResolver,
  diagnostic,
  presetFeatures,
  useLogger,
  type HamurContext,
} from "hamur/kit"
import type { ImageBuildOptions, ImageEndpointOptions, ImageProviderName } from "../types.ts"

/** True where the `hamur` provider transforms at run time: `hamur dev` on any preset, and a preset whose `features.imageTransforms` is not `unsupported`. */
export function transformsAtRunTime(hamur: HamurContext): boolean {
  return hamur.options.dev || presetFeatures(hamur.options.preset).imageTransforms !== "unsupported"
}

/** What `image.provider` names on this build. `auto` is `hamur` under `hamur dev`, else the preset's `features.imageService`, else `hamur`. */
export function resolveProvider(provider: string, hamur: HamurContext): ImageProviderName {
  if (provider !== "auto") return provider as ImageProviderName
  return (
    hamur.options.dev ? "hamur" : (presetFeatures(hamur.options.preset).imageService ?? "hamur")
  ) as ImageProviderName
}

/** Blob sources need run-time transforms: the build has no blob to read. */
export function blobsUntransformed(options: ImageBuildOptions, hamur: HamurContext): boolean {
  return options.sources.blob !== undefined && providersUsed(options).has("hamur") && !transformsAtRunTime(hamur)
}

/** The built-in providers a build may call: the default, the presets' and every configured entry. */
export function providersUsed(options: ImageBuildOptions): Set<string> {
  const named = [
    options.provider,
    ...Object.values(options.presets).flatMap((preset) => (preset.provider === undefined ? [] : [preset.provider])),
    ...Object.keys(options.providers),
  ]
  return new Set(named.map((name) => options.providers[name]?.builtIn ?? name))
}

/** The door with `/_hamur/image/**` where transforms run at run time; the 404 route on a build-variants preset with a server, none on `static`. */
export function setupEndpoint(options: ImageBuildOptions, hamur: HamurContext): void {
  if (blobsUntransformed(options, hamur)) {
    useLogger("image").warn(
      diagnostic(
        "HAMUR_W6005",
        `image.sources.blob needs run-time transforms; the ${hamur.options.preset} preset transforms at build, so blob sources are served untransformed`,
      ),
    )
  }
  if (!providersUsed(options).has("hamur")) return
  if (!transformsAtRunTime(hamur)) {
    if (hamur.options.preset !== "static") addServer(createResolver(import.meta.url).resolve("../server/miss.ts"))
    return
  }
  const { dev } = hamur.options
  const publicDirs = [hamur.options.publicDir, ...hamur.options.layers.map((layer) => layer.publicDir)]
  const own = options.dirs.length !== publicDirs.length || options.dirs.some((dir, i) => dir !== publicDirs[i])
  if (own && !dev) addServerAssets({ name: "image", dir: options.dirs[0]! })
  const endpoint: ImageEndpointOptions = {
    dev,
    dirs: dev ? options.dirs : [],
    assets: own && !dev,
    maxPixels: options.maxPixels,
    maxBytes: options.maxBytes,
    ...(options.sources.blob === undefined ? {} : { blobPrefix: options.sources.blob.prefix }),
  }
  // a template has no importer, so the app's @hamur/blob is resolved from its root
  const blob =
    endpoint.blobPrefix === undefined
      ? "export const useBlob = undefined;"
      : `export { useBlob } from ${JSON.stringify(Bun.resolveSync("@hamur/blob/server", hamur.options.rootDir))};`
  addTemplate({
    filename: "image/endpoint",
    getContents: () => `export default ${JSON.stringify(endpoint)};\n${blob}\n`,
  })
  addServer(createResolver(import.meta.url).resolve("../server/door.ts"))
}
