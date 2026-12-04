import type { FontFaceData, FontFormat, FontStyle, ResolveFontOptions } from "../types.ts"

export interface ParsedFace {
  family: string
  face: FontFaceData
}

/** The woff2-capable user agent: Google and Bunny answer by it. */
export const CHROME_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36"

const FORMATS: Record<string, FontFormat> = {
  woff2: "woff2",
  "woff2-variations": "woff2",
  woff: "woff",
  truetype: "ttf",
  "truetype-variations": "ttf",
  opentype: "otf",
  "opentype-variations": "otf",
}

export const normalizeFamily = (name: string): string => name.toLowerCase().replace(/[\s_-]+/g, "")

function splitTop(text: string, separator: string): string[] {
  const parts: string[] = []
  let depth = 0
  let quote = ""
  let start = 0
  for (let at = 0; at < text.length; at++) {
    const char = text[at]!
    if (quote) {
      if (char === "\\") at++
      else if (char === quote) quote = ""
    } else if (char === '"' || char === "'") quote = char
    else if (char === "(") depth++
    else if (char === ")") depth--
    else if (char === separator && depth === 0) {
      parts.push(text.slice(start, at))
      start = at + 1
    }
  }
  parts.push(text.slice(start))
  return parts.map((part) => part.trim()).filter(Boolean)
}

const unquote = (value: string): string => value.trim().replace(/^(["'])(.*)\1$/s, "$2")

function absoluteUrl(url: string): string {
  return url.startsWith("//") ? `https:${url}` : url
}

function parseSrc(value: string): FontFaceData["src"] {
  const out: FontFaceData["src"] = []
  for (const item of splitTop(value, ",")) {
    const local = /^local\(\s*(.*?)\s*\)$/s.exec(item)
    if (local) {
      out.push({ name: unquote(local[1]!) })
      continue
    }
    const url = /^url\(\s*(.*?)\s*\)\s*(?:format\(\s*(.*?)\s*\))?$/s.exec(item)
    if (!url) continue
    const format = url[2] ? FORMATS[unquote(url[2]).toLowerCase()] : undefined
    out.push({ url: absoluteUrl(unquote(url[1]!)), ...(format ? { format } : {}) })
  }
  return out
}

/** The characters of `glyphs`, each once, in first-seen order. */
export const uniqueGlyphs = (glyphs: string): string => [...new Set(Array.from(glyphs))].join("")

/** The `&text=` suffix of a Google CSS2 request, empty without glyphs. */
export const glyphsParam = (glyphs: string | undefined): string => {
  const text = uniqueGlyphs(glyphs ?? "")
  return text ? `&text=${encodeURIComponent(text)}` : ""
}

/** The `@font-face` rules of a provider's CSS; the `/* latin *\/` comment before a rule is its subset. */
export function parseFontFaces(css: string): ParsedFace[] {
  const out: ParsedFace[] = []
  const rule = /(?:\/\*\s*([^*]*?)\s*\*\/\s*)?@font-face\s*\{([^}]*)\}/g
  for (let match = rule.exec(css); match; match = rule.exec(css)) {
    const declarations = new Map<string, string>()
    for (const declaration of splitTop(match[2]!, ";")) {
      const colon = declaration.indexOf(":")
      if (colon > 0)
        declarations.set(declaration.slice(0, colon).trim().toLowerCase(), declaration.slice(colon + 1).trim())
    }
    const family = declarations.get("font-family")
    const src = parseSrc(declarations.get("src") ?? "")
    if (!family || !src.length) continue
    const field = (key: string, name: keyof FontFaceData): Partial<FontFaceData> => {
      const value = declarations.get(key)
      return value ? { [name]: value } : {}
    }
    const subset = match[1]
    out.push({
      family: unquote(family),
      face: {
        src,
        ...field("font-weight", "weight"),
        ...field("font-style", "style"),
        ...field("font-stretch", "stretch"),
        ...field("unicode-range", "unicodeRange"),
        ...field("font-display", "display"),
        ...field("font-feature-settings", "featureSettings"),
        ...field("font-variation-settings", "variationSettings"),
        ...(subset ? { subset } : {}),
      },
    })
  }
  return out
}

/** A face of a service with no subsets: a leading `/* Satoshi *\/` comment is not one. */
export function withoutSubset({ subset: _subset, ...face }: FontFaceData): FontFaceData {
  return face
}

/** A request that is not 2xx throws; `missing` statuses mean the service has no such family. */
export async function requestText(
  fetchFn: typeof fetch,
  url: string,
  options: { missing?: number[]; headers?: Record<string, string> } = {},
): Promise<string | undefined> {
  const response = await fetchFn(url, { headers: options.headers ?? { "user-agent": CHROME_UA } })
  if (options.missing?.includes(response.status)) return undefined
  if (!response.ok) throw new Error(`${new URL(url).host} answered ${response.status}`)
  return response.text()
}

export const weightRange = (weight: string): [number, number] => {
  const [low, high] = weight.split(" ").map(Number)
  return [low!, high ?? low!]
}

export const isRange = (weight: string): boolean => weight.includes(" ")

/** The faces a request asked for: styles, formats and the subsets a face names (a numbered `[0]` subset is a slice of a large family and stays). */
export function keepRequested(
  faces: FontFaceData[],
  options: Pick<ResolveFontOptions, "styles" | "subsets" | "formats">,
  only: { subsets?: boolean } = { subsets: true },
): FontFaceData[] {
  const out: FontFaceData[] = []
  for (const face of faces) {
    if (!options.styles.includes((face.style ?? "normal") as FontStyle)) continue
    if (only.subsets && face.subset && !/^\[\d+\]$/.test(face.subset) && !options.subsets.includes(face.subset))
      continue
    const src = face.src.filter((entry) => !("url" in entry) || !entry.format || options.formats.includes(entry.format))
    if (!src.some((entry) => "url" in entry)) continue
    out.push(only.subsets ? { ...face, src } : { ...withoutSubset(face), src })
  }
  return out
}
