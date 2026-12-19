import { join } from "node:path"
import {
  addServer,
  addServerAssets,
  addTemplate,
  createResolver,
  diagnostic,
  presetFeatures,
  runtimeName,
  useLogger,
  type HamurContext,
} from "hamur/kit"
import { blobStoresOf } from "./blob-store.ts"
import type { ImageBuildOptions, ImageEndpointOptions, ImageProviderName } from "../types.ts"
import { HAMUR_W6005 } from "../diagnostics/HAMUR_W6005.ts"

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
  return providersUsed(options).has("hamur") && !transformsAtRunTime(hamur)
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

const DOOR = "image/server"

/** A door whose one handler has the route of `image.endpoint.path`; the build reads a route only as a literal. */
export function routeDoor(
  path: string,
  name: "imageEndpoint" | "imageMiss",
): { handler: (from: string) => string; door: string } {
  const answer = name === "imageEndpoint" ? "answerImage" : "answerMiss"
  return {
    handler: (from) =>
      [
        `import { defineHandler } from "hamur/server";`,
        `import { ${answer} } from ${JSON.stringify(from)};`,
        "",
        `export const ${name} = defineHandler({`,
        `  route: ${JSON.stringify(`${path}**:path`)},`,
        `  method: "GET",`,
        "  raw: true,",
        `  handler: (_, { event }) => ${answer}(event),`,
        "});",
        "",
      ].join("\n"),
    door: `export { ${name} } from "./handler.ts";\n`,
  }
}

function addDoor(options: ImageBuildOptions, hamur: HamurContext, name: "imageEndpoint" | "imageMiss"): void {
  const r = createResolver(import.meta.url)
  if (options.endpoint.path === "/_hamur/image/") {
    addServer(r.resolve(name === "imageEndpoint" ? "../server/door.ts" : "../server/miss.ts"))
    return
  }
  const { handler, door } = routeDoor(options.endpoint.path, name)
  const answer = r.resolve(name === "imageEndpoint" ? "../server/answer.ts" : "../server/miss-answer.ts")
  addTemplate({
    filename: `${DOOR}/handler.ts`,
    write: true,
    getContents: (_hamur, module) => handler(module.importPath(answer)),
  })
  addTemplate({ filename: `${DOOR}/door.ts`, write: true, getContents: () => door })
  addServer(join(hamur.options.buildDir, DOOR, "door.ts"))
}

/** The door with `/_hamur/image/**`, or the route of `image.endpoint.path`, where transforms run at run time; the 404 route on a build-variants preset with a server, none on a static preset. */
export function setupEndpoint(options: ImageBuildOptions, hamur: HamurContext): void {
  if (options.sources.blob !== undefined && blobsUntransformed(options, hamur)) {
    useLogger("image").warn(diagnostic(HAMUR_W6005, { preset: hamur.options.preset }))
  }
  if (!providersUsed(options).has("hamur")) return
  if (!transformsAtRunTime(hamur)) {
    if (runtimeName(hamur.options.preset) !== "static") addDoor(options, hamur, "imageMiss")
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
    ...(options.endpoint.maxAge === 3600 ? {} : { maxAge: options.endpoint.maxAge }),
  }
  const blob =
    endpoint.blobPrefix === undefined ? undefined : Bun.resolveSync("@hamur/blob/server", hamur.options.rootDir)
  addTemplate({
    filename: "image/endpoint",
    getContents: (_hamur, module) => {
      const stores = blobStoresOf(hamur)
      return [
        ...stores.map(({ file }, i) => `import s${i} from ${JSON.stringify(module.importPath(file))};`),
        `export default ${JSON.stringify(endpoint)};`,
        blob === undefined
          ? "export const useBlob = undefined;"
          : `export { useBlob } from ${JSON.stringify(module.importPath(blob))};`,
        `export const stores = [${stores.map(({ prefix }, i) => `{ prefix: ${JSON.stringify(prefix)}, store: () => s${i} }`).join(", ")}];`,
        "",
      ].join("\n")
    },
  })
  addDoor(options, hamur, "imageEndpoint")
}
