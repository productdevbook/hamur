import { afterEach, describe, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { SOURCE_MAP_LIMITS, sourceMapLimitWarning } from "./source-map-limit.ts"

const MIB = 1024 * 1024
const dirs: string[] = []

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function server(files: Record<string, Uint8Array>): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-maps-"))
  dirs.push(dir)
  for (const [file, bytes] of Object.entries(files)) {
    await mkdir(join(dir, file, ".."), { recursive: true })
    await writeFile(join(dir, file), bytes)
  }
  return dir
}

const noise = (length: number) => crypto.getRandomValues(new Uint8Array(length))

describe("sourceMapLimitWarning", () => {
  test("maps over the encoded limit name their size, the limit and the page, across every map of the server", async () => {
    const dir = await server({
      "index.mjs.map": new Uint8Array(40 * MIB),
      "chunks/a.mjs.map": new Uint8Array(21 * MIB),
      "index.mjs": new Uint8Array(MIB),
    })
    expect(await sourceMapLimitWarning(dir, true)).toBe(
      diagnostic(
        "HAMUR_W2123",
        `The server source maps are 61 MiB encoded, over the 60 MiB Cloudflare takes (${SOURCE_MAP_LIMITS.source}); wrangler.json sets upload_source_maps to false so the deploy is not refused. The maps hold the sources of your files: set build.sourcemap.serverSources to false (the default) to write them without, set build.sourcemap.server to "none" to stop writing them, or set upload_source_maps in your wrangler config to decide yourself`,
      ),
    )
  })

  test("the string form of build.sourcemap is told to use the object form, not a key it does not have", async () => {
    const dir = await server({ "index.mjs.map": new Uint8Array(61 * MIB) })
    const warning = await sourceMapLimitWarning(dir, true, true)
    expect(warning).toContain('use the object form, { server: "linked" }, to write them without')
    expect(warning).not.toContain("build.sourcemap.serverSources")
  })

  test("maps written without sources name server alone as the way to stop writing them", async () => {
    const dir = await server({ "index.mjs.map": new Uint8Array(61 * MIB) })
    expect(await sourceMapLimitWarning(dir, false)).toBe(
      diagnostic(
        "HAMUR_W2123",
        `The server source maps are 61 MiB encoded, over the 60 MiB Cloudflare takes (${SOURCE_MAP_LIMITS.source}); wrangler.json sets upload_source_maps to false so the deploy is not refused. Set build.sourcemap.server to "none" to stop writing them, or set upload_source_maps in your wrangler config to decide yourself`,
      ),
    )
  })

  test("maps at the encoded limit, or none, do not warn", async () => {
    expect(
      await sourceMapLimitWarning(await server({ "index.mjs.map": new Uint8Array(60 * MIB) }), true),
    ).toBeUndefined()
    expect(await sourceMapLimitWarning(await server({ "index.mjs": new Uint8Array(70 * MIB) }), true)).toBeUndefined()
    expect(await sourceMapLimitWarning(join(tmpdir(), "hamur-maps-missing"), true)).toBeUndefined()
  })

  test("maps under the encoded limit but over the gzip limit warn with their gzip size", async () => {
    const warning = await sourceMapLimitWarning(await server({ "index.mjs.map": noise(16 * MIB) }), true)
    expect(warning).toContain("HAMUR_W2123")
    expect(warning).toMatch(/are 16(\.\d)? MiB gzipped, over the 15 MiB Cloudflare takes/)
  })

  test("a compressible map that is under both limits does not warn", async () => {
    expect(
      await sourceMapLimitWarning(await server({ "index.mjs.map": new Uint8Array(50 * MIB) }), true),
    ).toBeUndefined()
  })
})
