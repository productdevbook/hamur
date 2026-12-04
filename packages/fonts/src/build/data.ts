import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { addTemplate, addTypeTemplate, type HamurContext } from "hamur/kit"
import { familyKey } from "../scan.ts"
import type { FontData } from "../server/data.ts"
import type { FontFaceData } from "../types.ts"
import { writeAtomic } from "./cache.ts"
import { fileName, FONT_FACE, manifestSheets, ORIGIN, URL_OF } from "./preload.ts"

/** The families a build resolved and the faces they were written with, as `fonts:resolved` sees them. */
export interface FontRegistry {
  record(family: string, faces: FontFaceData[]): void
  /** Writes the names of the families recorded so far, once, for the typegen of the next run. */
  flush(): Promise<void>
}

interface Registered {
  names: Map<string, string>
  faces: Map<string, FontFaceData[]>
}

const FORMATS: Record<string, string> = {
  woff2: "woff2",
  woff: "woff",
  ttf: "ttf",
  otf: "otf",
  truetype: "ttf",
  opentype: "otf",
}
const unquote = (value: string): string => value.trim().replace(/^(["'])(.*)\1$/s, "$2")
const extensionOf = (url: string): string =>
  FORMATS[/\.([a-z0-9]+)$/i.exec(url.split(/[?#]/)[0]!)?.[1]?.toLowerCase() ?? ""] ?? ""

export function createFontRegistry(dir: string): FontRegistry & Registered {
  const registered: Registered = { names: new Map(), faces: new Map() }
  return {
    ...registered,
    record(family, faces) {
      const key = familyKey(family)
      registered.names.set(key, family)
      registered.faces.set(key, faces)
    },
    async flush() {
      await writeAtomic(join(dir, "families.json"), JSON.stringify([...registered.names.values()].sort()))
    },
  }
}

function declaration(rule: string, property: string): string | undefined {
  const found = new RegExp(`(?:^|[;{\\s])${property}\\s*:\\s*([^;}]*)`, "i").exec(rule)
  return found?.[1]?.trim()
}

/** The `src` of each face a build wrote for the registered families, read from the CSS of the client manifest, where the asset pipeline has put the final URLs. */
export async function builtFontData(
  hamur: HamurContext,
  names: Map<string, string>,
): Promise<Record<string, FontData[]>> {
  const table: Record<string, FontData[]> = {}
  const seen = new Set<string>()
  for (const { url: sheet, text } of await manifestSheets(hamur)) {
    const base = new URL(sheet, `${ORIGIN}/`)
    for (const rule of text.match(FONT_FACE) ?? []) {
      const family = names.get(familyKey(unquote(declaration(rule, "font-family") ?? "")))
      const source = declaration(rule, "src")
      if (!family || !source) continue
      for (const match of source.matchAll(URL_OF)) {
        const href = match[1] ?? match[2] ?? match[3] ?? ""
        if (!href || /^data:/i.test(href)) continue
        let resolved: URL
        try {
          resolved = new URL(href, base)
        } catch {
          continue
        }
        const src = resolved.origin === ORIGIN ? resolved.pathname + resolved.search : resolved.href
        const format = /^\s*format\(\s*(.*?)\s*\)/i.exec(
          source.slice(match.index! + match[0].length).replace(/^\s*/, ""),
        )
        const entry = {
          src,
          weight: declaration(rule, "font-weight") ?? "400",
          style: declaration(rule, "font-style") ?? "normal",
          format: (format && FORMATS[unquote(format[1]!).toLowerCase()]) || extensionOf(fileName(src)),
        }
        const id = `${family}\0${entry.src}\0${entry.weight}\0${entry.style}`
        if (seen.has(id)) continue
        seen.add(id)
        ;(table[family] ??= []).push(entry)
      }
    }
  }
  return table
}

function devFontData(registered: Registered): Record<string, FontData[]> {
  const table: Record<string, FontData[]> = {}
  for (const [key, faces] of registered.faces) {
    const entries: FontData[] = []
    for (const face of faces) {
      for (const entry of face.src) {
        if (!("url" in entry)) continue
        entries.push({
          src: entry.url,
          weight: face.weight ?? "400",
          style: face.style ?? "normal",
          format: entry.format ?? extensionOf(entry.url),
        })
      }
    }
    if (entries.length) table[registered.names.get(key)!] = entries
  }
  return table
}

async function previousFamilies(dir: string): Promise<string[]> {
  try {
    const names: unknown = JSON.parse(await readFile(join(dir, "families.json"), "utf8"))
    return Array.isArray(names) ? names.filter((name): name is string => typeof name === "string") : []
  } catch {
    return []
  }
}

/** The template `fonts/data` (read at the server build, after the client build wrote the URLs; in `hamur dev` the paths of the files) and the family names in `.hamur/types/fonts.d.ts`, which are those of the last build. */
export function setupData(hamur: HamurContext, dir: string): FontRegistry {
  const registry = createFontRegistry(dir)
  addTemplate({
    filename: "fonts/data",
    getContents: async () => {
      await registry.flush()
      return `export default ${JSON.stringify(hamur.options.dev ? devFontData(registry) : await builtFontData(hamur, registry.names))};\n`
    },
  })
  addTypeTemplate({
    filename: "fonts.d.ts",
    getContents: async () => {
      const names = (await previousFamilies(dir)).map((name) => `    ${JSON.stringify(name)}: true;`)
      return names.length
        ? `declare module "@hamur/fonts/server" {\n  interface HamurFontFamilies {\n${names.join("\n")}\n  }\n}\nexport {};\n`
        : "export {};\n"
    },
  })
  return registry
}
