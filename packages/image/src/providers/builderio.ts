import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageProvider } from "../types.ts"
import { JPG, option, withQuery } from "./shared.ts"

/** The Builder.io Image API; `options.origin` is the CDN (default `https://cdn.builder.io`), and a local `src` is the path below it, `api/v1/image/assets/<space>/<id>`. The service takes `fit` only with `format=webp`, so a `fit` without that format is not sent. */
export default {
  formats: ["webp", "jpeg", "png"],
  negotiates: false,
  fits: ["cover", "contain", "fill", "inside", "outside"],
  modifiers: [],
  getImage(src, { modifiers: m, options, baseURL }) {
    const query: string[] = []
    if (m.width !== undefined) query.push(`width=${m.width}`)
    if (m.height !== undefined) query.push(`height=${m.height}`)
    if (m.format !== undefined) query.push(`format=${JPG[m.format]}`)
    if (m.quality !== undefined) query.push(`quality=${m.quality}`)
    if (m.fit !== undefined && m.format === "webp") query.push(`fit=${m.fit}`)
    const url = REMOTE.test(src)
      ? src
      : `${option("builderio", options, "origin", "https://cdn.builder.io")}/${localPath(src, baseURL)}`
    return withQuery(url, query)
  },
} satisfies ImageProvider
