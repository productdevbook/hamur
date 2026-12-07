import { readdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { brotliCompressSync, constants } from "node:zlib"
import { gzipBytes } from "../build/gzip.ts"
import { memoKey, type ContentMemo, type MemoStep } from "../build/memo.ts"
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

export const COMPRESS_STEP: MemoStep = { name: "compress", version: 1 }

type Variant =
  { coding: "br"; quality: 11; mode: "text" | "generic" } | { coding: "zst"; level: 19 } | { coding: "gz"; level: 9 }

function compressed(bytes: Uint8Array<ArrayBuffer>, variant: Variant): Uint8Array {
  if (variant.coding === "br")
    return brotliCompressSync(bytes, {
      params: {
        [constants.BROTLI_PARAM_QUALITY]: variant.quality,
        [constants.BROTLI_PARAM_MODE]:
          variant.mode === "text" ? constants.BROTLI_MODE_TEXT : constants.BROTLI_MODE_GENERIC,
        [constants.BROTLI_PARAM_SIZE_HINT]: bytes.length,
      },
    })
  if (variant.coding === "zst") return new Uint8Array(Bun.zstdCompressSync(bytes, { level: variant.level }))
  return gzipBytes(bytes, { level: variant.level })
}

/**
 * `build.compressPublic`: a `.br`, `.zst` and `.gz` next to each compressible file of 1 KiB or more, for the codings on and when smaller; `.map` files are skipped.
 * With `memo`, each variant is looked up by the file's bytes before it is compressed.
 */
export async function compressPublic(
  dir: string,
  codings: CompressCodings | boolean = true,
  memo?: ContentMemo,
): Promise<string[]> {
  const on = compressCodings(codings)
  const written: string[] = []
  for (const name of (await readdir(dir, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile())) {
    const file = join(name.parentPath, name.name)
    const type = contentType(file)
    if (/\.(br|gz|zst|map)$/.test(file) || !COMPRESSIBLE.test(type)) continue
    const bytes = new Uint8Array(await readFile(file))
    if (bytes.length < MIN_SIZE) continue
    const variants: Array<[string, Variant]> = []
    if (on.brotli) variants.push([".br", { coding: "br", quality: 11, mode: TEXT.test(type) ? "text" : "generic" }])
    if (on.zstd) variants.push([".zst", { coding: "zst", level: 19 }])
    if (on.gzip) variants.push([".gz", { coding: "gz", level: 9 }])
    for (const [suffix, variant] of variants) {
      const key = memo && memoKey(COMPRESS_STEP, variant, [bytes])
      const found = key && (await memo!.get(COMPRESS_STEP, key))
      let output: Uint8Array | undefined
      if (found) output = found.smaller === false ? undefined : found.parts[0]
      else {
        const result = compressed(bytes, variant)
        output = result.length < bytes.length ? result : undefined
        if (key) await memo!.set(COMPRESS_STEP, key, output ? { parts: [output] } : { parts: [], smaller: false })
      }
      if (!output) continue
      await writeFile(`${file}${suffix}`, output)
      written.push(`${file}${suffix}`)
    }
  }
  return written
}
