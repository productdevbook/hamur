import { extensionOf } from "./media-type.ts"

/** The image endpoint as the build set it up; unset where it does not run. */
export interface MediaImages {
  /** The endpoint's route, `app.baseURL` included, with a slash at its end. */
  route: string
  maxBytes: number
  maxPixels: number
  widths: readonly number[]
}

/** What a media file's URL is made of. */
export interface MediaFile {
  id: string
  type: string
  bytes: number
  width: number | null
  height: number | null
  /** A picture that moves, which a resized copy would not. */
  asIs: boolean
  version: number
}

export interface MediaUrls {
  /** Whether the image endpoint makes the file's pictures, by what the row says of it. */
  made(file: MediaFile): boolean
  /** `/_hamur/cms/media/<id>.<version>.<ext>`, the file's one URL; `raw` is the extension of a picture the image endpoint would refuse, so `Img` shows it as it is. */
  url(file: MediaFile): string
  /** The endpoint's URL of the file at 256 pixels where it makes it, else `url`. */
  thumb(file: MediaFile): string
}

/** Where the CMS answers its files, an app path. */
export const MEDIA_ROUTE = "/_hamur/cms/media/"

/** The segment of `/api/_cms/media`, which no collection has as its name. */
export const MEDIA_NAME = "media"

/** The types the image endpoint decodes. */
const DECODED = new Set(["image/jpeg", "image/png", "image/webp"])
const THUMB = 256

const ID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}"
const IS_ID = new RegExp(`^${ID}$`)
const FILE = new RegExp(`^(${ID})(?:\\.([1-9]\\d{0,14})\\.([a-z0-9]+))?$`)

/** Whether `value` has the form of a file's id. */
export const isMediaId = (value: unknown): value is string => typeof value === "string" && IS_ID.test(value)

/** `<id>.<version>.<ext>`, or the `<id>` alone of a media reference. */
export function mediaFileName(name: string): { id: string; version?: number; extension?: string } | undefined {
  const [, id, version, extension] = FILE.exec(name) ?? []
  if (id === undefined) return undefined
  return version === undefined || extension === undefined ? { id } : { id, version: Number(version), extension }
}

/** The id of the file a `src` of the text names: a media reference, or the URL of one of its versions. */
export function mediaIdOf(src: unknown, baseURL: string): string | undefined {
  if (typeof src !== "string") return undefined
  const base = baseURL.replace(/\/+$/, "")
  const route = [`${base}${MEDIA_ROUTE}`, MEDIA_ROUTE].find((start) => src.startsWith(start))
  return route === undefined ? undefined : mediaFileName(src.slice(route.length))?.id
}

export function createMediaUrls(baseURL: string, images?: MediaImages): MediaUrls {
  const base = baseURL.replace(/\/+$/, "")
  const made: MediaUrls["made"] = ({ type, bytes, width, height, asIs }) =>
    images !== undefined &&
    DECODED.has(type) &&
    !asIs &&
    width !== null &&
    height !== null &&
    bytes <= images.maxBytes &&
    width * height <= images.maxPixels
  const pathOf = (file: MediaFile) => {
    const extension = images !== undefined && DECODED.has(file.type) && !made(file) ? "raw" : extensionOf(file.type)
    return `${MEDIA_ROUTE}${file.id}.${file.version}.${extension}`
  }
  const url: MediaUrls["url"] = (file) => `${base}${pathOf(file)}`
  return {
    made,
    url,
    thumb: (file) =>
      images?.widths.includes(THUMB) && made(file) ? `${images.route}w_${THUMB}${pathOf(file)}.webp` : url(file),
  }
}
