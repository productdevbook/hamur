import { readdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { brotliCompressSync, constants } from "node:zlib"
import { contentType } from "../shared/static.ts"

const MIN_SIZE = 1024
const COMPRESSIBLE =
  /^(text\/|application\/(javascript|json|xml|manifest\+json|wasm|vnd\.ms-fontobject)|image\/(svg\+xml|x-icon)|font\/(ttf|otf))/
const TEXT = /^(text\/|application\/(javascript|json|xml|manifest\+json)|image\/svg\+xml)/

export interface CompressCodings {
  gzip?: boolean
  brotli?: boolean
  zstd?: boolean
}

/** The codings a `build.compressPublic` value turns on: `true` is all three, an object the keys set to `true`. */
export function compressCodings(value: boolean | CompressCodings | undefined): Required<CompressCodings> {
  if (value === true) return { gzip: true, brotli: true, zstd: true }
  const set = value || {}
  return { gzip: set.gzip === true, brotli: set.brotli === true, zstd: set.zstd === true }
}

/** `build.compressPublic`: a `.br`, `.zst` and `.gz` next to each compressible file of 1 KiB or more, for the codings on and when smaller; `.map` files are skipped. */
export async function compressPublic(dir: string, codings: CompressCodings | boolean = true): Promise<string[]> {
  const on = compressCodings(codings)
  const written: string[] = []
  for (const name of (await readdir(dir, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile())) {
    const file = join(name.parentPath, name.name)
    const type = contentType(file)
    if (/\.(br|gz|zst|map)$/.test(file) || !COMPRESSIBLE.test(type)) continue
    const bytes = new Uint8Array(await readFile(file))
    if (bytes.length < MIN_SIZE) continue
    const variants: Array<[string, () => Uint8Array]> = []
    if (on.brotli) {
      variants.push([
        ".br",
        () =>
          brotliCompressSync(bytes, {
            params: {
              [constants.BROTLI_PARAM_QUALITY]: 11,
              [constants.BROTLI_PARAM_MODE]: TEXT.test(type)
                ? constants.BROTLI_MODE_TEXT
                : constants.BROTLI_MODE_GENERIC,
              [constants.BROTLI_PARAM_SIZE_HINT]: bytes.length,
            },
          }),
      ])
    }
    if (on.zstd) variants.push([".zst", () => new Uint8Array(Bun.zstdCompressSync(bytes, { level: 19 }))])
    if (on.gzip) variants.push([".gz", () => Bun.gzipSync(bytes, { level: 9 })])
    for (const [suffix, compress] of variants) {
      const compressed = compress()
      if (compressed.length >= bytes.length) continue
      await writeFile(`${file}${suffix}`, compressed)
      written.push(`${file}${suffix}`)
    }
  }
  return written
}
