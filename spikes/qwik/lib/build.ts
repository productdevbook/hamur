import { join, relative, resolve } from "node:path"
import { manifestHashOf, newRecord, qwikPlugin, ROOT, type StepRecord } from "./optimizer.ts"

export type ClientOutput = Bun.BuildMetafile["outputs"][string] & { file: string }

export interface ClientBuild {
  build: Bun.BuildOutput
  record: StepRecord
  outdir: string
  outputs: ClientOutput[]
  chunks: ClientOutput[]
  inputs: string[]
  mapping: Record<string, string>
  missing: string[]
  dropped: string[]
  manifest: { manifestHash: string; mapping: Record<string, string> }
  outputFile(key: string): string
}

export async function buildClient(entrypoints: string[], outdir: string): Promise<ClientBuild> {
  const record = newRecord()
  const build = await Bun.build({
    entrypoints,
    outdir,
    target: "browser",
    format: "esm",
    splitting: true,
    minify: true,
    metafile: true,
    naming: { entry: "[name].[ext]", chunk: "[hash].[ext]" },
    conditions: ["browser", "production"],
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [qwikPlugin({ target: "client", dev: false, record })],
  })
  const meta = build.metafile!
  const outputFile = (key: string) => relative(outdir, resolve(outdir, key)).replaceAll("\\", "/")
  const outputs = Object.entries(meta.outputs).map(([key, output]) => ({ file: outputFile(key), ...output }))
  const inputs = Object.keys(meta.inputs)
  const mapping: Record<string, string> = {}
  const missing: string[] = []
  const inGraph = new Set(inputs.map((key) => resolve(ROOT, key)))
  const dropped = [...record.segments].filter(([path]) => !inGraph.has(path)).map(([, s]) => `${s.origin}#${s.symbol}`)
  for (const [path, segment] of record.segments) {
    if (!inGraph.has(path)) continue
    const output = outputs.find((o) => o.exports.includes(segment.symbol))
    if (output) mapping[segment.symbol] = output.file
    else missing.push(`@hamur/adapter-qwik: segment ${segment.symbol} of ${segment.origin} is in no client chunk`)
  }
  return {
    build,
    record,
    outdir,
    outputs,
    chunks: outputs.filter((output) => output.file.endsWith(".js")),
    inputs,
    mapping,
    missing,
    dropped,
    manifest: { manifestHash: manifestHashOf(mapping), mapping },
    outputFile,
  }
}

export interface ServerBuildOptions {
  entry: string
  outdir: string
  manifest: { manifestHash: string; mapping: Record<string, string> }
  target?: "bun" | "node" | "browser"
  dev?: boolean
  /** The server minify of a `hamur build`. */
  minify?: boolean
}

export async function buildServer(
  options: ServerBuildOptions,
): Promise<{ build: Bun.BuildOutput; record: StepRecord }> {
  const record = newRecord()
  const target = options.target ?? "bun"
  const dev = options.dev ?? false
  const build = await Bun.build({
    entrypoints: [options.entry],
    outdir: options.outdir,
    target,
    format: "esm",
    metafile: true,
    // The cloudflare preset's shape: one file, and the conditions Workers resolve before "browser".
    ...(target === "browser" ? { splitting: false, conditions: ["workerd", "worker"] } : { splitting: true }),
    naming: { entry: "index.mjs", chunk: "chunks/[hash].mjs" },
    ...(options.minify ? { minify: { whitespace: true, syntax: true, identifiers: false, keepNames: true } } : {}),
    define: { "process.env.NODE_ENV": dev ? '"development"' : '"production"' },
    plugins: [
      qwikPlugin({
        target: "server",
        dev,
        record,
        manifestSource: () => `export const manifest = ${JSON.stringify(options.manifest)}`,
      }),
    ],
  })
  return { build, record }
}

/** The client output file a request names under `base`, as a Hamur build serves its chunks. */
export function clientFile(client: ClientBuild, base: string, pathname: string): Response | undefined {
  if (!pathname.startsWith(base)) return undefined
  const file = pathname.slice(base.length)
  if (!client.chunks.some((chunk) => chunk.file === file)) return undefined
  return new Response(Bun.file(join(client.outdir, file)), {
    headers: { "content-type": "text/javascript; charset=utf-8" },
  })
}

export const documentOf = (body: string, title: string) =>
  `<!doctype html>\n<html lang="en">\n<head><meta charset="utf-8"><link rel="icon" href="data:,"><title>${title}</title></head>\n<body>${body}</body>\n</html>\n`
