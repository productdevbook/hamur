import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageFit, ImageProvider } from "../types.ts"
import { JPG, option, withQuery } from "./shared.ts"

const FITS: Partial<Record<ImageFit, string>> = { cover: "crop", inside: "bounds" }
const ORIENT = { 90: "r", 180: "hv", 270: "l" } as const

/** Fastly Image Optimizer; `options.origin` is the service's domain and is unset when it serves the app's own domain. A remote `src` gets the query as it is. `fit=bounds` there is `inside` and `fit=crop` is `cover`; `fit` takes effect only with both sizes. */
export default {
  formats: ["avif", "webp", "jpeg", "png"],
  negotiates: true,
  fits: ["cover", "inside"],
  modifiers: ["rotate"],
  getImage(src, { modifiers: m, options, baseURL }) {
    const query: string[] = []
    if (m.width !== undefined) query.push(`width=${m.width}`)
    if (m.height !== undefined) query.push(`height=${m.height}`)
    if (m.fit !== undefined) query.push(`fit=${FITS[m.fit]}`)
    query.push(m.format === undefined ? "auto=webp" : `format=${JPG[m.format]}`)
    if (m.quality !== undefined) query.push(`quality=${m.quality}`)
    if (m.rotate !== undefined) query.push(`orient=${ORIENT[m.rotate]}`)
    if (REMOTE.test(src)) return withQuery(src, query)
    const origin = options.origin === undefined ? "" : option("fastly", options, "origin")
    return withQuery(
      origin === "" ? `${baseURL}${localPath(src, baseURL)}` : `${origin}/${localPath(src, baseURL)}`,
      query,
    )
  },
} satisfies ImageProvider
