import { fromBase64Url, toBase64Url } from "hamur/server/internal"
import { isSide } from "../options.ts"

/** One image to rasterise: the template's HTML, the content of the wrapper document's `<body>`. */
export interface RasterJob {
  html: string
  width: number
  height: number
  /** `app.baseURL`. */
  baseURL: string
  /** The page's path (`/blog/a`) and the template's name, for the messages. */
  page: string
  template: string
}

/** What a run-time rasteriser knows of the request; `undefined` bytes mean the preset has no browser now and the route answers SVG. */
export interface RasterRequest {
  origin: string
  /** `site.url`, the origin the cloudflare browser loads the template's URLs from. */
  site?: string
  env?: Record<string, unknown>
}

export type RuntimeRaster = (job: RasterJob, request: RasterRequest) => Promise<Uint8Array | undefined>

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

/** Whether `bytes` start with the PNG signature. */
export const isPng = (bytes: Uint8Array): boolean => PNG_SIGNATURE.every((byte, index) => bytes[index] === byte)

/** The answer header of a prerender request that hands the build its image. */
export const OG_HEADER = "x-hamur-og-image"

/** What the header carries: `file` is the URL path below `_hamur/og/`. */
export interface PrerenderImage {
  file: string
  html: string
  width: number
  height: number
  template: string
}

const encoder = new TextEncoder()
const decoder = new TextDecoder("utf-8", { fatal: true })

export function encodePrerenderImage(image: PrerenderImage): string {
  return toBase64Url(encoder.encode(JSON.stringify(image)))
}

export function decodePrerenderImage(value: string): PrerenderImage | undefined {
  const bytes = fromBase64Url(value)
  if (!bytes) return undefined
  let image: unknown
  try {
    image = JSON.parse(decoder.decode(bytes))
  } catch {
    return undefined
  }
  if (typeof image !== "object" || image === null) return undefined
  const { file, html, width, height, template } = image as Record<string, unknown>
  if (
    typeof file !== "string" ||
    typeof html !== "string" ||
    typeof template !== "string" ||
    !isSide(width) ||
    !isSide(height)
  )
    return undefined
  return { file, html, width, height, template }
}
