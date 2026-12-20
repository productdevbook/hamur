import { fromBase64Url, sha256Hex, toBase64Url } from "hamur/server/internal"
import { isSide } from "./options.ts"

export type ImageExt = "png" | "svg" | "html"

/** `<p>`: the template, props and size an image URL carries. */
export type ImageParams = [template: string, props: Record<string, unknown>, width: number, height: number]

export interface ImageKey {
  page: string
  template: string
  /** The template version of `#hamur/og-image/config`. */
  version: string
  props: Record<string, unknown>
  width: number
  height: number
}

/** Below `<baseURL>`: the prefix of every image URL. */
export const IMAGE_PREFIX = "_hamur/og/"

/** The longest path and query the image route reads; a longer URL is refused before anything is decoded. */
export const MAX_URL_LENGTH = 16 * 1024

const encoder = new TextEncoder()
const decoder = new TextDecoder("utf-8", { fatal: true })

/** FNV-1a (32-bit) over the UTF-8 of `text`, as 8 lower-case hex digits. */
export function fnv1a(text: string): string {
  let hash = 0x811c9dc5
  for (const byte of encoder.encode(text)) hash = Math.imul(hash ^ byte, 0x01000193)
  return (hash >>> 0).toString(16).padStart(8, "0")
}

/** `<page>`: the path below `app.baseURL` without its slashes, `index` for `/`. */
export function pageOf(path: string): string {
  return path.replace(/^\/+|\/+$/g, "") || "index"
}

/** `<v>`: changes whenever the image would, since files below `_hamur/` are served immutable. */
export function imageVersion({ page, template, version, props, width, height }: ImageKey): string {
  return fnv1a(JSON.stringify([page, template, version, props, width, height]))
}

export function encodeParams(params: ImageParams): string {
  return toBase64Url(encoder.encode(JSON.stringify(params)))
}

const isPlain = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** The params of `<p>`, or `undefined` for text that is not one. */
export function decodeParams(text: string): ImageParams | undefined {
  const bytes = fromBase64Url(text)
  if (!bytes) return undefined
  let value: unknown
  try {
    value = JSON.parse(decoder.decode(bytes))
  } catch {
    return undefined
  }
  if (!Array.isArray(value) || value.length !== 4) return undefined
  const [template, props, width, height] = value as unknown[]
  if (typeof template !== "string" || !isPlain(props) || !isSide(width) || !isSide(height)) return undefined
  return [template, props, width, height]
}

/** The file name below `_hamur/og/`, each page segment URL-encoded. */
export function imageFile(page: string, v: string, ext: ImageExt): string {
  return `${page.split("/").map(encodeURIComponent).join("/")}.${v}.${ext}`
}

/** What a prerendered image is drawn from: the template's HTML, the size, `ogImage.fonts` and `ogImage.emoji`. */
export interface DrawnImage {
  html: string
  width: number
  height: number
  fonts: string[]
  emoji: "noto" | false
}

/** The file name of a prerendered image, `<v>.png` with `<v>` the hash of what it shows, so pages that show one image share one file. */
export async function drawnFile({ html, width, height, fonts, emoji }: DrawnImage): Promise<string> {
  return `${(await sha256Hex(JSON.stringify([html, width, height, fonts, emoji]))).slice(0, 16)}.png`
}

/** `<s>`: the text the signature covers, with the page decoded. */
export function signedText(page: string, v: string, ext: ImageExt, p: string): string {
  return `${page}.${v}.${ext}?p=${p}`
}

const FILE = /^(.+)\.([0-9a-f]{8})\.(png|svg|html)$/

/** `<page>.<v>.<ext>` of the path below `_hamur/og/`, or `undefined` for a path that is not one. */
export function parseImageFile(path: string): { page: string; v: string; ext: ImageExt } | undefined {
  const match = FILE.exec(path)
  if (!match) return undefined
  let segments: string[]
  try {
    segments = match[1]!.split("/").map(decodeURIComponent)
  } catch {
    return undefined
  }
  if (segments.some((segment) => segment === "" || segment === "." || segment === ".." || segment.includes("/")))
    return undefined
  return { page: segments.join("/"), v: match[2]!, ext: match[3] as ImageExt }
}
