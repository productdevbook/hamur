import { createHash } from "node:crypto"
import { readdir, readFile } from "node:fs/promises"
import { join, relative, sep } from "node:path"
import type { PrerenderedPage } from "../build/prerender.ts"
import { isPublicPath } from "../shared/static.ts"

/** The precompressed variants of a public file, by coding and file suffix. */
export const VARIANTS: Array<[coding: string, suffix: string]> = [
  ["br", ".br"],
  ["zstd", ".zst"],
  ["gzip", ".gz"],
]
const BATCH = 32

export interface PublicAsset {
  size: number
  etag: string
  encodings?: string[]
  /** The HTML of a prerendered page, whose address `app.trailingSlash` gives its form. */
  page?: true
}

export interface PublicAssets {
  version: 1
  files: Record<string, PublicAsset>
}

/** The strong content ETag: `"<size hex>-<first 16 hex of the SHA-256>"`. */
export function contentETag(bytes: Uint8Array): string {
  return `"${bytes.length.toString(16)}-${createHash("sha256").update(bytes).digest("hex").slice(0, 16)}"`
}

/** The files that are the HTML of a page the prerender wrote. */
export const pageFiles = (pages: readonly PrerenderedPage[]): Set<string> =>
  new Set(pages.flatMap(({ file }) => (file.endsWith(".html") ? [file] : [])))

/** The public asset table of `publicDir`, with the files of `pages` marked; keys are sorted, so one tree gives one table. */
export async function publicAssets(publicDir: string, pages: ReadonlySet<string> = new Set()): Promise<PublicAssets> {
  const paths = (await readdir(publicDir, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => relative(publicDir, join(entry.parentPath, entry.name)).split(sep).join("/"))
    .filter(isPublicPath)
  const all = new Set(paths)
  const encodingsOf = (path: string) =>
    VARIANTS.filter(([, suffix]) => all.has(`${path}${suffix}`)).map(([coding]) => coding)
  const isVariant = (path: string) =>
    VARIANTS.some(([, suffix]) => path.endsWith(suffix) && all.has(path.slice(0, -suffix.length)))
  const listed = paths.filter((path) => !isVariant(path)).toSorted()
  const files: Record<string, PublicAsset> = {}
  for (let i = 0; i < listed.length; i += BATCH) {
    const batch = await Promise.all(
      listed.slice(i, i + BATCH).map(async (path) => {
        const bytes = new Uint8Array(await readFile(join(publicDir, ...path.split("/"))))
        const encodings = encodingsOf(path)
        return [
          path,
          {
            size: bytes.length,
            etag: contentETag(bytes),
            ...(encodings.length ? { encodings } : {}),
            ...(pages.has(path) ? { page: true as const } : {}),
          },
        ] as const
      }),
    )
    for (const [path, asset] of batch) files[path] = asset
  }
  return { version: 1, files }
}

/** Writes the public asset table of `publicDir` to `file` (`.output/server/public-assets.json`). */
export async function writePublicAssets(
  publicDir: string,
  file: string,
  pages?: ReadonlySet<string>,
): Promise<PublicAssets> {
  const table = await publicAssets(publicDir, pages)
  await Bun.write(file, `${JSON.stringify(table, null, 2)}\n`)
  return table
}
