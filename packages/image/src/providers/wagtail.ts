import { localPath } from "../runtime/source.ts"
import type { ImageFit, ImageProvider } from "../types.ts"
import { option } from "./shared.ts"

const FITS: Partial<Record<ImageFit, string>> = { cover: "fill", inside: "max", outside: "min" }
const FORMATS = { avif: "avif", webp: "webp", jpeg: "jpeg", png: "png" } as const
const QUALITY = { avif: "avifquality", webp: "webpquality", jpeg: "jpegquality" } as const

/** Wagtail's dynamic image serve view, `<origin>/<src>/<filter spec>/`, where `src` is the path of the view below `options.origin` up to the filter spec (`images/<id>`). Wagtail signs a URL for its exact filter spec, so the view must be one that takes unsigned specs. `fill` is `cover`, `max` is `inside` and `min` is `outside`; `quality` needs a `format` since each format has its own filter. */
export default {
  formats: ["avif", "webp", "jpeg", "png"],
  negotiates: false,
  fits: ["cover", "inside", "outside"],
  modifiers: [],
  getImage(src, { modifiers: m, options, baseURL }) {
    const spec: string[] = []
    const { width: w, height: h } = m
    if (m.fit !== undefined && w !== undefined && h !== undefined) spec.push(`${FITS[m.fit]}-${w}x${h}`)
    else if (w !== undefined) spec.push(`width-${w}`)
    else if (h !== undefined) spec.push(`height-${h}`)
    else spec.push("original")
    if (m.format !== undefined) {
      spec.push(`format-${FORMATS[m.format]}`)
      if (m.quality !== undefined && m.format !== "png") spec.push(`${QUALITY[m.format]}-${m.quality}`)
    }
    return `${option("wagtail", options, "origin")}/${localPath(src, baseURL)}/${spec.join("|")}/`
  },
} satisfies ImageProvider
