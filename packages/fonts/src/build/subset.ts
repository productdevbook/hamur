import { basename, extname, join } from "node:path"
import { subsetFont } from "../subset/sfnt.ts"
import { writeWoff2 } from "../subset/woff2.ts"
import type { FontFaceData } from "../types.ts"
import { sha256, writeAtomic } from "./cache.ts"
import { cffNotSubset, gvarNotSubset, type FontProblem } from "./problems.ts"

export interface FontSubsetter {
  /** Each face's first readable TrueType file cut to `glyphs` and written as WOFF2; a CFF or `gvar` font, and a face with no readable file, is kept whole. */
  subset(family: string, faces: FontFaceData[], glyphs: string): Promise<FontFaceData[]>
}

type Cut = { path: string } | { skipped: "cff" | "gvar" } | undefined

/** Subsets of `local`, `src` and downloaded files, written to `<dir>/<file>-<hash>.woff2`. */
export function createSubsetter(
  dir: string,
  read: (url: string) => Promise<Uint8Array | undefined>,
  report: (problem: FontProblem) => void,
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
              const problem = result.skipped === "cff" ? cffNotSubset(family) : gvarNotSubset(family)
              if (!reported.has(problem.warning)) {
                reported.add(problem.warning)
                report(problem)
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
