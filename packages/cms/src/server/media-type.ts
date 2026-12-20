const ascii = (bytes: Uint8Array, start: number, end: number): string =>
  String.fromCharCode(...bytes.subarray(start, end))

const BRANDS: Record<string, string> = {
  avif: "image/avif",
  avis: "image/avif",
  heic: "image/heic",
  heix: "image/heic",
  heim: "image/heic",
  heis: "image/heic",
  hevc: "image/heic",
  hevx: "image/heic",
  mif1: "image/heic",
  msf1: "image/heic",
  "qt  ": "video/quicktime",
  "M4A ": "audio/mp4",
  "M4B ": "audio/mp4",
}

const RIFF: Record<string, string> = { WEBP: "image/webp", WAVE: "audio/wav", "AVI ": "video/x-msvideo" }

/** One part of what may stand before the root element: a prolog or an instruction, a comment, or a doctype with its own declarations. */
const BEFORE_ROOT = /^(?:<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<!doctype[^[>]*(?:\[[\s\S]*?\]\s*)?>)\s*/i

/** Whether the text of `head` is an SVG document: its root element after a prolog, comments and a doctype. */
function isSvg(head: Uint8Array): boolean {
  let text = new TextDecoder().decode(head.subarray(0, 65_536)).trimStart()
  for (let before = BEFORE_ROOT.exec(text); before; before = BEFORE_ROOT.exec(text)) text = text.slice(before[0].length)
  return /^<(?:[\w.-]+:)?svg[\s/>]/i.test(text)
}

/** A container that holds sound or pictures: `claimed` says which when it names the same container. */
const either = (claimed: string, container: string, fallback: string) =>
  claimed === `audio/${container}` || claimed === `video/${container}` ? claimed : fallback

/** The media type of a file by its first bytes, `undefined` for bytes of none it knows. */
export function sniffMedia(head: Uint8Array, claimed: string = ""): string | undefined {
  const four = ascii(head, 0, 4)
  if (head[0] === 0x89 && ascii(head, 1, 8) === "PNG\r\n\x1a\n") return "image/png"
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "image/jpeg"
  if (four === "GIF8") return "image/gif"
  if (four === "RIFF") return RIFF[ascii(head, 8, 12)]
  if (ascii(head, 4, 8) === "ftyp") return BRANDS[ascii(head, 8, 12)] ?? either(claimed, "mp4", "video/mp4")
  if (four === "II*\0" || four === "MM\0*") return "image/tiff"
  if (four === "\0\0\x01\0") return "image/x-icon"
  if (four.startsWith("BM") && head.length > 26 && ascii(head, 6, 10) === "\0\0\0\0") return "image/bmp"
  if (four === "\x1aE\xdf\xa3")
    return ascii(head, 0, 64).includes("webm") ? either(claimed, "webm", "video/webm") : "video/x-matroska"
  if (four === "OggS") return either(claimed, "ogg", "audio/ogg")
  if (four === "fLaC") return "audio/flac"
  if (four.startsWith("ID3")) return "audio/mpeg"
  if (head[0] === 0xff && (head[1]! & 0xf6) === 0xf0) return "audio/aac"
  if (head[0] === 0xff && (head[1]! & 0xe0) === 0xe0 && (head[1]! & 0x06) !== 0) return "audio/mpeg"
  if (ascii(head, 0, 5) === "%PDF-") return "application/pdf"
  return isSvg(head) ? "image/svg+xml" : undefined
}

const SVG = "image/svg+xml"
/** The types a site takes only when its settings list them: one can carry script, the other is made of its metadata. */
const LISTED_ONLY: readonly string[] = [SVG, "image/tiff"]

/** Whether a site takes files of `type`: an image, video, audio or PDF but those of `LISTED_ONLY`, and what `listed` names. */
export const takesType = (type: string, listed: readonly string[]): boolean =>
  listed.includes(type) ||
  (!LISTED_ONLY.includes(type) && (/^(?:image|video|audio)\//.test(type) || type === "application/pdf"))

const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "image/heic": "heic",
  "image/tiff": "tiff",
  "image/bmp": "bmp",
  "image/x-icon": "ico",
  [SVG]: "svg",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
  "video/x-matroska": "mkv",
  "video/ogg": "ogv",
  "video/x-msvideo": "avi",
  "audio/mp4": "m4a",
  "audio/mpeg": "mp3",
  "audio/ogg": "ogg",
  "audio/webm": "weba",
  "audio/wav": "wav",
  "audio/flac": "flac",
  "audio/aac": "aac",
  "application/pdf": "pdf",
}

/** The largest file of a library: what one `PUT` to a bucket takes. */
export const FILE_MAX = 5_000_000_000

/** The extension of a file of `type` in its URL; `bin` for a type the sniffer never names. */
export const extensionOf = (type: string): string => EXTENSIONS[type] ?? "bin"

/** Whether a browser may show a file of `type` at its own URL: pictures but SVG, video and audio; the rest is downloaded. */
export const showsInline = (type: string): boolean =>
  type !== SVG && Object.hasOwn(EXTENSIONS, type) && type !== "application/pdf"

/** The extensions of the files a browser could run as a page of the site where their host sends no header: SVG, and types the sniffer never names. */
export const RUNS_AS_PAGE: readonly string[] = [EXTENSIONS[SVG]!, "bin"]

/** Whether a PNG or a WebP moves, which a resized copy would not; so may a PNG whose `head` ends before its pixels. */
export function isAnimated(head: Uint8Array, type: string): boolean {
  if (type === "image/webp") return ascii(head, 12, 16) === "VP8X" && (head[20]! & 0x02) !== 0
  if (type !== "image/png") return false
  for (let at = 8; at + 8 <= head.length;) {
    const chunk = ascii(head, at + 4, at + 8)
    if (chunk === "acTL") return true
    if (chunk === "IDAT") return false
    at += 12 + new DataView(head.buffer, head.byteOffset + at, 4).getUint32(0)
  }
  return true
}
