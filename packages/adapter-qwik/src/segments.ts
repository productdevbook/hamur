import { createHash } from "node:crypto"
import { dirname, resolve } from "node:path"
import type { BunPlugin } from "bun"
import type { Adapter, AdapterBuildContext } from "hamur/adapter"
import { useHamur } from "hamur/kit"
import {
  builtClient,
  builtPublicPath,
  freshState,
  mappingOf,
  setMapping,
  setSourceDirs,
  type Segment,
} from "./build-state.ts"
import type { QwikSymbolManifest } from "./manifest.ts"
import { SEGMENT } from "./optimize.ts"

const NAMESPACE = "hamur-qwik"

/** The first 8 hex characters of the SHA-256 of the sorted mapping. */
export const manifestHashOf = (mapping: Record<string, string>): string =>
  createHash("sha256")
    .update(JSON.stringify(Object.entries(mapping).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))))
    .digest("hex")
    .slice(0, 8)

/**
 * `symbol → chunk file` for every segment of the client graph: a segment is in the graph when its path is a key of the
 * metafile's `inputs` (resolved against `cwd`), and its chunk is the output whose `exports` name it.
 */
export function symbolMapping(
  segments: Map<string, Segment>,
  metafile: Bun.BuildMetafile,
  cwd: string,
): QwikSymbolManifest {
  const inGraph = new Set(Object.keys(metafile.inputs).map((key) => resolve(cwd, key)))
  const chunkOf = new Map<string, string>()
  for (const [key, output] of Object.entries(metafile.outputs))
    for (const name of output.exports) if (!chunkOf.has(name)) chunkOf.set(name, key.replace(/^\.\//, ""))
  const found: Array<[string, string]> = []
  const missing: string[] = []
  for (const [path, segment] of segments) {
    if (!inGraph.has(path)) continue
    const chunk = chunkOf.get(segment.symbol)
    if (chunk) found.push([segment.symbol, chunk])
    else missing.push(`@hamur/adapter-qwik: segment ${segment.symbol} of ${segment.origin} is in no client chunk`)
  }
  if (missing.length) throw new Error(missing.join("\n"))
  const mapping = Object.fromEntries(found.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
  return { manifestHash: manifestHashOf(mapping), mapping }
}

function manifestModule(ctx: AdapterBuildContext): string {
  if (ctx.dev)
    return `export const manifest = ${JSON.stringify({ manifestHash: "dev", mapping: {} })};\nexport const publicPath = "";\n`
  const manifest = mappingOf(ctx.buildDir)
  if (!manifest && ctx.target === "server")
    throw new Error(
      "@hamur/adapter-qwik: the server build needs the symbol mapping of the client build, which has not run",
    )
  return `export const manifest = ${JSON.stringify(manifest ?? { manifestHash: "", mapping: {} })};\nexport const publicPath = ${JSON.stringify(builtPublicPath(ctx.buildDir) ?? "")};\n`
}

/** Answers `@qwik.dev/core/build` and `@hamur/adapter-qwik/manifest` in every build, and the segment modules from memory in a client build. */
export function segmentsPlugin(ctx: AdapterBuildContext): BunPlugin {
  const state = freshState(ctx)
  const server = ctx.target === "server"
  return {
    name: "hamur-qwik-segments",
    setup(build) {
      build.onResolve({ filter: /^@qwik\.dev\/core\/build$/ }, () => ({ path: "build", namespace: NAMESPACE }))
      build.onResolve({ filter: /^@hamur\/adapter-qwik\/manifest$/ }, () => ({
        path: "manifest",
        namespace: NAMESPACE,
      }))
      build.onLoad({ filter: /^(?:build|manifest)$/, namespace: NAMESPACE }, ({ path }) => ({
        loader: "js",
        contents:
          path === "build"
            ? `export const isServer = ${server}, isBrowser = ${!server}, isDev = ${ctx.dev};\n`
            : manifestModule(ctx),
      }))
      if (server || ctx.dev) return
      build.onResolve({ filter: SEGMENT }, ({ path, importer }) => {
        if (!importer) return undefined
        const absolute = resolve(dirname(importer), path)
        return state.segments.has(absolute) ? { path: absolute, namespace: "file" } : undefined
      })
      build.onLoad({ filter: SEGMENT, namespace: "file" }, ({ path }) => {
        const segment = state.segments.get(path)
        return segment ? { contents: segment.code, loader: "js" } : undefined
      })
    },
  }
}

export const qwikHooks: NonNullable<Adapter["hooks"]> = {
  "modules:done": () => {
    const { buildDir, srcDir, layers } = useHamur().options
    setSourceDirs(buildDir, [srcDir, ...layers.map((layer) => layer.srcDir)])
  },
  "build:before": () => {
    const { build, dev } = useHamur().options
    if (!dev && (build.clientBundle === "single" || build.clientBundle === "inline"))
      throw new Error(
        `@hamur/adapter-qwik: build.clientBundle ${JSON.stringify(build.clientBundle)} cannot build a Qwik app: each segment is a chunk of its own, loaded on its first event. Set build.clientBundle to "split"`,
      )
  },
  "build:manifest": (manifest, client) => {
    const { buildDir } = useHamur().options
    setMapping(
      buildDir,
      symbolMapping(builtClient(buildDir)?.segments ?? new Map(), client.metafile, process.cwd()),
      manifest.publicPath ?? "",
    )
  },
}
