import { extensionOf } from "./media-type.ts"

/** The image endpoint as the build set it up; unset where it does not run. */
export interface MediaImages {
  /** The endpoint's route, `app.baseURL` included, with a slash at its end. */
  route: string
  /** `image.sources.blob.prefix`. */
  prefix: string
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
  /** The image endpoint's URL of a picture it makes, else the CMS's own. */
  url(tenant: string, file: MediaFile): string
  /** `url` at 256 pixels where the endpoint makes it. */
  thumb(tenant: string, file: MediaFile): string
  /** `/_hamur/cms/media/<id>.<version>.<ext>`, which answers every file as it was uploaded. */
  file(file: Pick<MediaFile, "id" | "type" | "version">): string
}

/** Where the CMS answers its files, an app path. */
export const MEDIA_ROUTE = "/_hamur/cms/media/"

const MADE: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }
const THUMB = 256

/** The `v` modifier of a file's version: 8 hex digits. */
export const versionTag = (version: number): string => version.toString(16).padStart(8, "0")

export function createMediaUrls(baseURL: string, images?: MediaImages): MediaUrls {
  const base = baseURL.replace(/\/+$/, "")
  const file: MediaUrls["file"] = ({ id, type, version }) =>
    `${base}${MEDIA_ROUTE}${id}.${version}.${extensionOf(type)}`
  const made: MediaUrls["made"] = ({ type, bytes, width, height, asIs }) =>
    images !== undefined &&
    Object.hasOwn(MADE, type) &&
    !asIs &&
    width !== null &&
    height !== null &&
    bytes <= images.maxBytes &&
    width * height <= images.maxPixels
  const pictured = (tenant: string, media: MediaFile, width?: number): string => {
    if (!images || !made(media)) return file(media)
    const modifiers = `v_${versionTag(media.version)}${width === undefined ? "" : `,w_${width}`}`
    const key = [...images.prefix.split("/").filter(Boolean), encodeURIComponent(tenant), "media", media.id]
    return `${images.route}${modifiers}/${key.map(encodeURIComponent).join("/")}.${MADE[media.type]}`
  }
  return {
    made,
    url: (tenant, media) => pictured(tenant, media),
    thumb: (tenant, media) => pictured(tenant, media, images?.widths.includes(THUMB) ? THUMB : undefined),
    file,
  }
}
