import { existsSync, readdirSync } from "node:fs"
import { rename } from "node:fs/promises"
import { extname, join } from "node:path"
import {
  coversAny,
  emojiCodePoints,
  EMOJI_FAMILY,
  holdsEmoji,
  withFonts,
  type OgEmojiFace,
  type OgFontData,
} from "../fonts.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E6108 } from "../diagnostics/HAMUR_E6108.ts"
import { HAMUR_E6109 } from "../diagnostics/HAMUR_E6109.ts"

export type FontFormat = "woff2" | "woff" | "ttf" | "otf"

/** What is read of `@hamur/fonts`, declared here so that an app without it still type checks. */
export interface FontFaceData {
  src: Array<{ url: string; format?: FontFormat } | { name: string }>
  weight?: string
  style?: string
  unicodeRange?: string
}

export interface FontProvider {
  resolveFont(
    family: string,
    options: { weights: string[]; styles: string[]; subsets: string[]; formats: FontFormat[]; fetch: typeof fetch },
  ): Promise<{ fonts: FontFaceData[] } | undefined>
}

const PROVIDERS = "@hamur/fonts/providers"

export interface FontScope {
  /** The `public/` folders of the app and each layer; `fonts/` below each is searched. */
  publicDirs: string[]
  /** `<cacheDir>/og-image/fonts` keeps the files a provider names. */
  cacheDir: string
  /** The providers of `@hamur/fonts`, `undefined` when it is not installed. */
  providers(): Promise<Record<string, FontProvider> | undefined>
  /** The order the app's `fonts.priority` gives; the names without a provider are skipped. */
  priority?: string[]
  fetch?: typeof fetch
}

export interface FontSource {
  /** The rules of `ogImage.fonts`, and no emoji. */
  base(): Promise<OgFontData>
  /** Every Noto Color Emoji face, for a server bundle that renders any text. */
  allEmoji(): Promise<OgEmojiFace[]>
  /** The template's HTML with its fonts in front, and the emoji faces its text needs. */
  apply(html: string): Promise<string>
}

const DEFAULT_PRIORITY = ["google", "bunny", "fontshare", "fontsource"]
const FORMATS: Record<string, FontFormat> = { ".woff2": "woff2", ".woff": "woff", ".ttf": "ttf", ".otf": "otf" }
const MIME: Record<FontFormat, string> = { woff2: "font/woff2", woff: "font/woff", ttf: "font/ttf", otf: "font/otf" }
const CSS_FORMAT: Record<FontFormat, string> = { woff2: "woff2", woff: "woff", ttf: "truetype", otf: "opentype" }
const REMOTE = /^https?:\/\//i
const normal = (text: string): string => text.toLowerCase().replace(/[\s_-]+/g, "")

/** `"Inter:400"` as its family and weight. */
export function parseFont(entry: string): { family: string; weight: string } {
  const at = entry.lastIndexOf(":")
  return { family: entry.slice(0, at), weight: entry.slice(at + 1) }
}

const notFound = (entry: string): DiagnosticError => new DiagnosticError(HAMUR_E6109, { name: JSON.stringify(entry) })

export const fontNotFound = (entry: string): string => notFound(entry).text

/** `@hamur/fonts` is an optional peer, loaded when it is there. */
export async function loadProviders(): Promise<Record<string, FontProvider> | undefined> {
  try {
    return ((await import(PROVIDERS)) as { remoteProviders: Record<string, FontProvider> }).remoteProviders
  } catch (error) {
    const missing =
      error instanceof Error &&
      ((error as { code?: string }).code === "ERR_MODULE_NOT_FOUND" ||
        /Cannot find (?:package|module)/.test(error.message)) &&
      error.message.includes("@hamur/fonts")
    if (missing) return undefined
    throw error
  }
}

/** `public/fonts/<family>-<weight>.(woff2|woff|ttf|otf)`, the family compared without case, spaces, dashes and underscores. */
function publicFace(scope: FontScope, family: string, weight: string): FontFaceData | undefined {
  const suffix = `-${weight}`
  for (const dir of scope.publicDirs.map((root) => join(root, "fonts"))) {
    if (!existsSync(dir)) continue
    for (const name of readdirSync(dir).sort()) {
      const format = FORMATS[extname(name).toLowerCase()]
      const stem = name.slice(0, name.length - extname(name).length)
      if (!format || !stem.endsWith(suffix) || normal(stem.slice(0, -suffix.length)) !== normal(family)) continue
      return { src: [{ url: join(dir, name), format }], weight, style: "normal" }
    }
  }
  return undefined
}

export function createFontSource(entries: string[], emoji: "noto" | false, scope: FontScope): FontSource {
  const fetchFn = scope.fetch ?? globalThis.fetch
  const answers = new Map<string, Promise<FontFaceData[] | undefined>>()
  const files = new Map<string, Promise<Uint8Array>>()
  let loaded: Promise<Record<string, FontProvider> | undefined> | undefined

  const providerFaces = async (
    family: string,
    weight: string,
    subsets: string[],
  ): Promise<FontFaceData[] | undefined> => {
    const providers = await (loaded ??= scope.providers())
    if (!providers) return undefined
    const names = (scope.priority ?? DEFAULT_PRIORITY).filter((name) => providers[name])
    for (const name of names) {
      try {
        const found = await providers[name]!.resolveFont(family, {
          weights: [weight],
          styles: ["normal"],
          subsets,
          formats: ["woff2"],
          fetch: fetchFn,
        })
        if (found && found.fonts.length > 0) return found.fonts
      } catch {
        continue
      }
    }
    return undefined
  }

  const facesOf = (family: string, weight: string, subsets: string[]): Promise<FontFaceData[] | undefined> => {
    const key = `${family}:${weight}`
    let answer = answers.get(key)
    if (!answer) {
      answer = providerFaces(family, weight, subsets).then((faces) => {
        if (faces) return faces
        const found = publicFace(scope, family, weight)
        return found ? [found] : undefined
      })
      answers.set(key, answer)
    }
    return answer
  }

  const download = async (url: string, entry: string): Promise<Uint8Array> => {
    if (!REMOTE.test(url)) return new Uint8Array(await Bun.file(url).arrayBuffer())
    const ext = extname(new URL(url).pathname) || ".woff2"
    const target = join(scope.cacheDir, `${new Bun.CryptoHasher("sha256").update(url).digest("hex")}${ext}`)
    const cached = Bun.file(target)
    if (await cached.exists()) return new Uint8Array(await cached.arrayBuffer())
    const response = await fetchFn(url)
    if (!response.ok)
      throw new DiagnosticError(HAMUR_E6108, { entry: JSON.stringify(entry), url, response: response.status })
    const bytes = new Uint8Array(await response.arrayBuffer())
    const part = `${target}.${process.pid}.part`
    await Bun.write(part, bytes)
    await rename(part, target)
    return bytes
  }

  const srcOf = async (face: FontFaceData, entry: string): Promise<string | undefined> => {
    const file = face.src.find((item): item is { url: string; format?: FontFormat } => "url" in item)
    if (!file) return undefined
    let bytes = files.get(file.url)
    if (!bytes) files.set(file.url, (bytes = download(file.url, entry)))
    const format = file.format ?? FORMATS[extname(file.url.split("?")[0]!).toLowerCase()] ?? "woff2"
    return `url(data:${MIME[format]};base64,${Buffer.from(await bytes).toString("base64")}) format("${CSS_FORMAT[format]}")`
  }

  const rule = (family: string, face: FontFaceData, weight: string, src: string): string =>
    `@font-face{font-family:${JSON.stringify(family)};src:${src};font-weight:${face.weight ?? weight};font-style:${face.style ?? "normal"};${face.unicodeRange ? `unicode-range:${face.unicodeRange};` : ""}font-display:block}`

  let base: Promise<OgFontData> | undefined
  const makeBase = async (): Promise<OgFontData> => {
    const rules: string[] = []
    for (const entry of entries) {
      const { family, weight } = parseFont(entry)
      const faces = await facesOf(family, weight, ["latin", "latin-ext"])
      if (!faces) throw notFound(entry)
      for (const face of faces) {
        const src = await srcOf(face, entry)
        if (src) rules.push(rule(family, face, weight, src))
      }
    }
    return { css: rules.join("\n"), families: [...new Set(entries.map((entry) => parseFont(entry).family))], emoji: [] }
  }

  const emojiFaces = async (only: number[] | undefined): Promise<OgEmojiFace[]> => {
    if (emoji !== "noto") return []
    const faces = await facesOf(EMOJI_FAMILY, "400", ["emoji", "latin"])
    if (!faces) throw notFound(`${EMOJI_FAMILY}:400`)
    const out: OgEmojiFace[] = []
    for (const face of faces) {
      if (only && !coversAny(face.unicodeRange, only)) continue
      const src = await srcOf(face, `${EMOJI_FAMILY}:400`)
      if (src) out.push({ ...(face.unicodeRange ? { range: face.unicodeRange } : {}), src })
    }
    return out
  }

  return {
    base: () => (base ??= makeBase()),
    allEmoji: () => emojiFaces(undefined),
    async apply(html) {
      const fonts = await (base ??= makeBase())
      return withFonts(html, {
        ...fonts,
        emoji: emoji === "noto" && holdsEmoji(html) ? await emojiFaces(emojiCodePoints(html)) : [],
      })
    },
  }
}
