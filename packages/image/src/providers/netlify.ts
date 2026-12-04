import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageFit, ImageFormat, ImageProvider } from "../types.ts"

const FITS: Partial<Record<ImageFit, string>> = { cover: "cover", inside: "contain", fill: "fill" }
const FORMATS: Record<ImageFormat, string> = { avif: "avif", webp: "webp", jpeg: "jpg", png: "png" }

/** The Netlify Image CDN; `fit=contain` there is `inside`. */
export default {
  formats: ["avif", "webp", "jpeg", "png"],
  negotiates: true,
  fits: ["cover", "inside", "fill"],
  modifiers: [],
  getImage(src, { modifiers: m, baseURL }) {
    const url = REMOTE.test(src) ? src : `${baseURL}${localPath(src, baseURL)}`
    const query = [`url=${encodeURIComponent(url)}`]
    if (m.width !== undefined) query.push(`w=${m.width}`)
    if (m.height !== undefined) query.push(`h=${m.height}`)
    if (m.fit !== undefined) query.push(`fit=${FITS[m.fit]}`)
    if (m.format !== undefined) query.push(`fm=${FORMATS[m.format]}`)
    if (m.quality !== undefined) query.push(`q=${m.quality}`)
    return `/.netlify/images?${query.join("&")}`
  },
} satisfies ImageProvider
