import { readdir, stat } from "node:fs/promises"
import { join } from "node:path"
import { gzipBytes } from "../build/gzip.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { formatMiB } from "./output-limit.ts"

const MIB = 1024 * 1024

/** What Cloudflare takes of the source maps of one Worker version: 60 MiB encoded, 15 MiB gzipped. */
export const SOURCE_MAP_LIMITS = {
  bytes: 60 * MIB,
  gzipBytes: 15 * MIB,
  source: "https://developers.cloudflare.com/workers/observability/source-maps/",
}

/** The `.map` files below `dir`, each with its size. */
async function mapFiles(dir: string): Promise<Array<{ path: string; bytes: number }>> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true }).catch(() => [])
  return Promise.all(
    entries
      .filter((entry) => entry.isFile() && entry.name.endsWith(".map"))
      .map(async (entry) => {
        const path = join(entry.parentPath, entry.name)
        return { path, bytes: (await stat(path)).size }
      }),
  )
}

async function gzipTotal(files: Array<{ path: string }>): Promise<number> {
  const sizes = await Promise.all(
    files.map(async (file) => gzipBytes((await Bun.file(file.path).bytes()) as Uint8Array<ArrayBuffer>).length),
  )
  return sizes.reduce((sum, bytes) => sum + bytes, 0)
}

/** The warning for a server whose source maps are past what Cloudflare takes, or `undefined`; it names `serverSources` (or, for the string form of `build.sourcemap`, the object form) as the cause when the maps hold the sources, and the gzip size is read only when the files alone are under the limit. */
export async function sourceMapLimitWarning(
  serverDir: string,
  serverSources: boolean,
  asString = false,
): Promise<string | undefined> {
  const files = await mapFiles(serverDir)
  const total = files.reduce((sum, file) => sum + file.bytes, 0)
  const zipped = total > SOURCE_MAP_LIMITS.bytes || total === 0 ? undefined : await gzipTotal(files)
  const size =
    total > SOURCE_MAP_LIMITS.bytes
      ? `${formatMiB(total)} encoded, over the ${formatMiB(SOURCE_MAP_LIMITS.bytes)}`
      : zipped !== undefined && zipped > SOURCE_MAP_LIMITS.gzipBytes
        ? `${formatMiB(zipped)} gzipped, over the ${formatMiB(SOURCE_MAP_LIMITS.gzipBytes)}`
        : undefined
  if (!size) return undefined
  return diagnostic(
    "HAMUR_W2123",
    `The server source maps are ${size} Cloudflare takes (${SOURCE_MAP_LIMITS.source}); wrangler.json sets upload_source_maps to false so the deploy is not refused. ${
      serverSources && asString
        ? 'The maps hold the sources of your files, which the string form of build.sourcemap writes: use the object form, { server: "linked" }, to write them without, or { server: "none" } to stop writing them, or set upload_source_maps in your wrangler config to decide yourself'
        : serverSources
          ? 'The maps hold the sources of your files: set build.sourcemap.serverSources to false (the default) to write them without, set build.sourcemap.server to "none" to stop writing them, or set upload_source_maps in your wrangler config to decide yourself'
          : 'Set build.sourcemap.server to "none" to stop writing them, or set upload_source_maps in your wrangler config to decide yourself'
    }`,
  )
}
