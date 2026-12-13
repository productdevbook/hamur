import type { ImageMeta } from "hamur"
import type { ImageFormat, ImageProvider, ImageProviderChoice, ImageRuntimeOptions } from "../types.ts"
import { imagePreloadLink, type ImagePreloadLink, type ImgAttributes, type ImgCommonOptions } from "./img.ts"

/** `Img`'s props, with a list of formats for the `<source>` elements and the format of the `<img>`. */
export type PictureOptions = Omit<ImgCommonOptions, "format"> &
  ImageProviderChoice & {
    format?: ImageFormat | ImageFormat[]
    legacyFormat?: ImageFormat
  }

export interface PictureParts {
  sources: { type: string; srcset: string; sizes?: string }[]
  img: Record<string, unknown>
}

export type PictureAttributes = (props: object) => PictureParts

export interface PictureEnvironment {
  options: Pick<ImageRuntimeOptions, "provider" | "presets" | "format">
  providers: Record<string, ImageProvider>
}

/** The preload link of a `Picture`: its first `<source>` with `type`, or the `<img>` when there is none. */
export function picturePreloadLink(parts: PictureParts): ImagePreloadLink {
  return imagePreloadLink(parts.img, parts.sources[0])
}

const TRANSPARENT = /\.(?:png|webp|gif)$/i
const ALPHA_FORMATS = ["png", "webp", "gif"]

/** The `<source>` attributes and the `<img>` attributes of a `<picture>`; every adapter only renders them. */
export function createPictureAttributes(img: ImgAttributes, env: PictureEnvironment): PictureAttributes {
  return (props: object) => {
    const { format, legacyFormat, ...rest } = props as PictureOptions & Record<string, unknown>
    const src = (rest as { src?: string | ImageMeta }).src
    const path = (typeof src === "string" ? src : (src?.src ?? "")).split(/[?#]/)[0]!
    const alpha = typeof src === "object" && src !== null ? ALPHA_FORMATS.includes(src.format) : TRANSPARENT.test(path)
    const legacy: ImageFormat = legacyFormat ?? (alpha ? "png" : "jpeg")
    const attributes = img({ ...rest, format: legacy })

    const preset =
      typeof rest.preset === "string" && Object.hasOwn(env.options.presets, rest.preset)
        ? env.options.presets[rest.preset]
        : undefined
    const named =
      (typeof rest.provider === "string" ? rest.provider : undefined) ?? preset?.provider ?? env.options.provider
    const made = env.providers[named === "auto" ? "hamur" : named]?.formats ?? []
    const formats = [
      ...new Set(format === undefined ? env.options.format : Array.isArray(format) ? format : [format]),
    ].filter((candidate) => candidate !== legacy && made.includes(candidate))

    const sources: PictureParts["sources"] = []
    for (const candidate of formats) {
      const resolved = img({ ...rest, format: candidate })
      if (resolved.src === attributes.src) return { sources: [], img: attributes }
      sources.push({
        type: `image/${candidate}`,
        srcset: String(resolved.srcset ?? resolved.src),
        ...(resolved.sizes === undefined ? {} : { sizes: String(resolved.sizes) }),
      })
    }
    return { sources, img: attributes }
  }
}
