import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageFit, ImageProvider } from "../types.ts"
import { JPG, withQuery } from "./shared.ts"

const FITS: Partial<Record<ImageFit, string>> = { cover: "crop", inside: "clip", fill: "scale" }
const OWN = new Set(["w", "h", "fit", "fm", "q", "auto"])

/** Unsplash's image CDN, which is imgix: `src` is a photo path or an `images.unsplash.com` URL, whose own `w`, `h`, `fit`, `fm`, `q` and `auto` are replaced. `options.origin` is `https://images.unsplash.com`. */
export default {
  formats: ["avif", "webp", "jpeg", "png"],
  negotiates: true,
  fits: ["cover", "inside", "fill"],
  modifiers: [],
  getImage(src, { modifiers: m, options, baseURL }) {
    const origin =
      typeof options.origin === "string" ? options.origin.replace(/\/+$/, "") : "https://images.unsplash.com"
    const full = REMOTE.test(src) ? src : `${origin}/${localPath(src, baseURL)}`
    const [path = "", search = ""] = full.split("?", 2)
    const kept = search.split("&").filter((pair) => pair !== "" && !OWN.has(pair.split("=", 1)[0]!))
    const query = [...kept]
    if (m.width !== undefined) query.push(`w=${m.width}`)
    if (m.height !== undefined) query.push(`h=${m.height}`)
    if (m.fit !== undefined) query.push(`fit=${FITS[m.fit]}`)
    query.push(m.format === undefined ? "auto=format" : `fm=${JPG[m.format]}`)
    if (m.quality !== undefined) query.push(`q=${m.quality}`)
    return withQuery(path, query)
  },
} satisfies ImageProvider
