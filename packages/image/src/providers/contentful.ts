import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageFit, ImageProvider } from "../types.ts"
import { JPG, option, withQuery } from "./shared.ts"

const FITS: Partial<Record<ImageFit, string>> = { cover: "fill", contain: "pad", fill: "scale" }

/** The Contentful Images API; a local `src` is the asset's path below `options.origin` (default `https://images.ctfassets.net`). `fit=fill` there is `cover`, `fit=pad` is `contain` and `fit=scale` is `fill`. */
export default {
  formats: ["avif", "webp", "jpeg", "png"],
  negotiates: false,
  fits: ["cover", "contain", "fill"],
  modifiers: [],
  getImage(src, { modifiers: m, options, baseURL }) {
    const query: string[] = []
    if (m.width !== undefined) query.push(`w=${m.width}`)
    if (m.height !== undefined) query.push(`h=${m.height}`)
    if (m.fit !== undefined) query.push(`fit=${FITS[m.fit]}`)
    if (m.format !== undefined) query.push(`fm=${JPG[m.format]}`)
    if (m.quality !== undefined) query.push(`q=${m.quality}`)
    if (REMOTE.test(src)) return withQuery(src, query)
    return withQuery(
      `${option("contentful", options, "origin", "https://images.ctfassets.net")}/${localPath(src, baseURL)}`,
      query,
    )
  },
} satisfies ImageProvider
