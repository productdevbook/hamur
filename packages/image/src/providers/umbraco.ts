import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageFit, ImageProvider } from "../types.ts"
import { JPG, withQuery } from "./shared.ts"

const FITS: Record<ImageFit, string> = { cover: "crop", contain: "pad", fill: "stretch", inside: "max", outside: "min" }

/** Umbraco's ImageSharp.Web query, `?width=300&rmode=crop`; its resize modes are `crop` for `cover`, `pad` for `contain`, `stretch` for `fill`, `max` for `inside` and `min` for `outside`. `options.origin` is the site's URL for a local `src` (unset: the app's own domain); a remote `src` is returned as it is. */
export default {
  formats: ["avif", "webp", "jpeg", "png"],
  negotiates: false,
  fits: ["cover", "contain", "fill", "inside", "outside"],
  modifiers: [],
  getImage(src, { modifiers: m, options, baseURL }) {
    if (REMOTE.test(src)) return src
    const origin = typeof options.origin === "string" ? options.origin.replace(/\/+$/, "") : ""
    const query: string[] = []
    if (m.width !== undefined) query.push(`width=${m.width}`)
    if (m.height !== undefined) query.push(`height=${m.height}`)
    if (m.fit !== undefined) query.push(`rmode=${FITS[m.fit]}`)
    if (m.format !== undefined) query.push(`format=${JPG[m.format]}`)
    if (m.quality !== undefined) query.push(`quality=${m.quality}`)
    return withQuery(`${origin}/${localPath(src, baseURL)}`, query)
  },
} satisfies ImageProvider
