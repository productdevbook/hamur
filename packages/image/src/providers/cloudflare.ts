import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageFit, ImageProvider } from "../types.ts"
import { hex } from "./shared.ts"

const FITS: Partial<Record<ImageFit, string>> = { cover: "cover", inside: "contain", contain: "pad" }

/** Cloudflare Image Transformations, which the zone must have turned on; `fit=contain` there is `inside` and `fit=pad` is `contain`. */
export default {
  formats: ["avif", "webp", "jpeg", "png"],
  negotiates: true,
  fits: ["cover", "inside", "contain"],
  modifiers: ["background", "blur"],
  getImage(src, { modifiers: m, baseURL }) {
    const options: string[] = []
    if (m.width !== undefined) options.push(`width=${m.width}`)
    if (m.height !== undefined) options.push(`height=${m.height}`)
    if (m.fit !== undefined) options.push(`fit=${FITS[m.fit]}`)
    if (m.quality !== undefined) options.push(`quality=${m.quality}`)
    options.push(`format=${m.format ?? "auto"}`)
    if (m.background !== undefined) {
      const color = hex(m.background)
      options.push(`background=${color === m.background ? encodeURIComponent(color) : `%23${color}`}`)
    }
    if (m.blur !== undefined) options.push(`blur=${m.blur}`)
    const source = REMOTE.test(src) ? src : `${baseURL.slice(1)}${localPath(src, baseURL)}`
    return `/cdn-cgi/image/${options.join(",")}/${source}`
  },
} satisfies ImageProvider
