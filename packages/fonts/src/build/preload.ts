import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { addServer, addTemplate, createResolver, type HamurContext } from "hamur/kit"
import type { ResolvedFontsOptions } from "../options.ts"
import type { FontFaceData } from "../types.ts"

/** The file names of the faces a document should preload, collected while the CSS is transformed. */
export interface PreloadNames {
  add(faces: FontFaceData[], subsets: string[]): void
  has(file: string): boolean
}

const HASH = /-[0-9a-zA-Z]{8}(\.[^.]+)$/
export const FONT_FACE = /@font-face\s*\{[^}]*\}/gi
export const URL_OF = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\)/gi
export const ORIGIN = "http://hamur.invalid"

export const fileName = (url: string): string => {
  const name = url.split(/[?#]/)[0]!.split(/[\\/]/).pop()!
  try {
    return decodeURIComponent(name)
  } catch {
    return name
  }
}

/**
 * Of one family's faces, those of the `latin` subset, else of the first of `subsets`, and a face with no subset unless it is a
 * slice of a large family: Google names no subset for one, which has a `unicode-range` and shares its weight and style.
 */
export function preloadedFaces(faces: FontFaceData[], subsets: string[]): FontFaceData[] {
  const wanted = faces.some((face) => face.subset === "latin") ? "latin" : subsets[0]
  const slice = (face: FontFaceData): boolean =>
    face.unicodeRange !== undefined &&
    faces.some((other) => other !== face && other.weight === face.weight && other.style === face.style)
  return faces.filter((face) => (face.subset === undefined ? !slice(face) : face.subset === wanted))
}

export function createPreloadNames(): PreloadNames {
  const names = new Set<string>()
  return {
    add(faces, subsets) {
      for (const face of preloadedFaces(faces, subsets)) {
        const first = face.src.find((entry): entry is { url: string } => "url" in entry)
        if (first) names.add(fileName(first.url))
      }
    },
    has: (file) => names.has(file) || names.has(file.replace(HASH, "$1")),
  }
}

export function cssURLs(manifest: unknown, into = new Set<string>()): Set<string> {
  if (typeof manifest === "string") {
    if (manifest.endsWith(".css")) into.add(manifest)
  } else if (Array.isArray(manifest)) {
    for (const item of manifest) cssURLs(item, into)
  } else if (typeof manifest === "object" && manifest !== null) {
    for (const [key, value] of Object.entries(manifest))
      if (key !== "inline" && key !== "integrity") cssURLs(value, into)
  }
  return into
}

/** The text of each stylesheet of the client manifest, by its URL; an inlined one is read from the manifest, the others from the output directory. */
export async function manifestSheets(hamur: HamurContext): Promise<Array<{ url: string; text: string }>> {
  const { manifest, options } = hamur
  const dir = join(options.outputDir, "public", options.app.buildAssetsDir.replace(/^\/+|\/+$/g, ""))
  const sheets: Array<{ url: string; text: string }> = []
  for (const url of cssURLs(manifest)) {
    const text = manifest.inline?.[url] ?? (await readFile(join(dir, fileName(url)), "utf8").catch(() => undefined))
    if (text !== undefined) sheets.push({ url, text })
  }
  return sheets
}

/** The font files each stylesheet of the manifest uses and `names` lists, by the stylesheet's URL; a `data:` URL is never listed. */
export async function preloadTable(hamur: HamurContext, names: PreloadNames): Promise<Record<string, string[]>> {
  const table: Record<string, string[]> = {}
  for (const { url: sheet, text } of await manifestSheets(hamur)) {
    const base = new URL(sheet, `${ORIGIN}/`)
    const fonts = new Set<string>()
    for (const rule of text.match(FONT_FACE) ?? []) {
      for (const match of rule.matchAll(URL_OF)) {
        const href = match[1] ?? match[2] ?? match[3] ?? ""
        if (!href || /^data:/i.test(href)) continue
        let resolved: URL
        try {
          resolved = new URL(href, base)
        } catch {
          continue
        }
        if (names.has(fileName(resolved.pathname)))
          fonts.add(resolved.origin === ORIGIN ? resolved.pathname + resolved.search : resolved.href)
      }
    }
    if (fonts.size) table[sheet] = [...fonts]
  }
  return table
}

/** The template `fonts/preloads` and the door whose server plugin writes the preload links; `hamur dev` has an empty table. */
export function setupPreload(options: ResolvedFontsOptions, hamur: HamurContext, names: PreloadNames): void {
  if (!options.defaults.preload && !options.families.some((family) => family.preload)) return
  addTemplate({
    filename: "fonts/preloads",
    getContents: async () =>
      `export default ${JSON.stringify(hamur.options.dev ? {} : await preloadTable(hamur, names))};\n`,
  })
  addServer(createResolver(import.meta.url).resolve("../server/door.ts"))
}
