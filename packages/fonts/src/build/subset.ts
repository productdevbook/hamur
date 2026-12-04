import { basename, extname, join } from "node:path"
import { subsetFont } from "../subset/sfnt.ts"
import { writeWoff2 } from "../subset/woff2.ts"
import type { FontFaceData } from "../types.ts"
import { sha256, writeAtomic } from "./cache.ts"

export interface FontSubsetter {
  /** Each face's first readable TrueType file cut to `glyphs` and written as WOFF2; a CFF or `gvar` font, and a face with no readable file, is kept whole. */
  subset(family: string, faces: FontFaceData[], glyphs: string): Promise<FontFaceData[]>
}

type Cut = { path: string } | { skipped: "cff" | "gvar" } | undefined

/** Subsets of `local`, `src` and downloaded files, written to `<dir>/<file>-<hash>.woff2`. */
export function createSubsetter(
  dir: string,
  read: (url: string) => Promise<Uint8Array | undefined>,
  report: (message: string) => void,
): FontSubsetter {
  const cuts = new Map<string, Promise<Cut>>()
  const reported = new Set<string>()

  const cut = async (url: string, glyphs: string): Promise<Cut> => {
    const bytes = await read(url)
    if (!bytes) return undefined
    let result: ReturnType<typeof subsetFont>
    try {
      result = subsetFont(bytes, glyphs)
    } catch {
      return undefined
    }
    if (result.outlines !== "glyf") return { skipped: result.outlines }
    const target = join(
      dir,
      `${basename(url, extname(url))}-${sha256(`${sha256(bytes)}\n${glyphs}`).slice(0, 8)}.woff2`,
    )
    await writeAtomic(target, writeWoff2(result.tables))
    return { path: target }
  }

  return {
    subset(family, faces, glyphs) {
      const set = [...new Set(Array.from(glyphs))].sort().join("")
      return Promise.all(
        faces.map(async (face) => {
          for (const entry of face.src) {
            if (!("url" in entry)) continue
            const key = `${entry.url}\n${set}`
            let pending = cuts.get(key)
            if (!pending) cuts.set(key, (pending = cut(entry.url, set)))
            const result = await pending
            if (!result) continue
            if ("skipped" in result) {
              const message =
                result.skipped === "cff"
                  ? `[fonts] ${family} is CFF; glyphs applies to TrueType outlines only`
                  : `[fonts] ${family} is a variable font with gvar; glyphs does not subset it`
              if (!reported.has(message)) {
                reported.add(message)
                report(message)
              }
              return face
            }
            return {
              ...face,
              src: [...face.src.filter((source) => !("url" in source)), { url: result.path, format: "woff2" as const }],
            }
          }
          return face
        }),
      )
    },
  }
}
