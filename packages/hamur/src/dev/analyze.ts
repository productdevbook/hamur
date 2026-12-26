import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { analyzeTarget, type AnalyzeTarget } from "../build/analyze.ts"
import { buildClient, clientOutDir } from "../build/client.ts"
import { createContext } from "../build/context.ts"
import { clientSizes, createReport } from "../build/route-report.ts"
import type { RunnerOptions } from "./runner-protocol.ts"

/** `api/analyze`: one page route's first-load JS, the same figure `hamur build` prints. */
export interface DevAnalyzeRoute {
  path: string
  name?: string
  bytes: number
  gzip: number
  files: string[]
}

/** `api/analyze`: the `stats.json` client target plus the first-load JS of each route. */
export interface DevAnalyzeReport {
  client: AnalyzeTarget
  routes: DevAnalyzeRoute[]
}

export type DevAnalyzeOptions = Pick<RunnerOptions, "rootDir" | "dotenv" | "mode" | "configFile" | "set" | "overrides">

/** One production client build in its own temp directory, with its own context, so `.output`, `.hamur/` and the dev build stay as they are. */
export async function runDevAnalyze({ overrides, ...flags }: DevAnalyzeOptions): Promise<DevAnalyzeReport> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-analyze-"))
  try {
    const hamur = await createContext({
      ...flags,
      dev: false,
      overrides: {
        ...overrides,
        outputDir: join(dir, "output"),
        buildDir: join(dir, "build"),
        cacheDir: join(dir, "cache"),
      },
    })
    try {
      const client = await buildClient(hamur)
      hamur.manifest = client.manifest
      const outdir = clientOutDir(hamur)
      const report = createReport(hamur, await clientSizes(hamur), [])
      return {
        client: await analyzeTarget({
          metafile: client.output.metafile!,
          outdir,
          rootDir: hamur.options.rootDir,
          importMap: hamur.chunkURLs,
        }),
        routes: report.routes.map(({ path, name, firstLoad }) => ({
          path,
          ...(name === undefined ? {} : { name }),
          bytes: firstLoad.bytes,
          gzip: firstLoad.gzip,
          files: firstLoad.files,
        })),
      }
    } finally {
      await hamur.hooks.callHook("close")
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
