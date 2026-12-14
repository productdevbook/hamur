import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageProvider } from "../types.ts"
import { option, withQuery } from "./shared.ts"

/** Bunny Optimizer on a pull zone; `options.origin` is the zone's URL, `https://example.b-cdn.net` for example. It converts to `webp` and `png` by `format` and serves WebP to browsers that accept it; the docs give no behaviour for both `width` and `height`, so no fit is made; a remote `src` is returned as it is. */
export default {
  formats: ["webp", "png"],
  negotiates: true,
  fits: [],
  modifiers: ["blur"],
  getImage(src, { modifiers: m, options, baseURL }) {
    if (REMOTE.test(src)) return src
    const origin = option("bunny", options, "origin")
    const query: string[] = []
    if (m.width !== undefined) query.push(`width=${m.width}`)
    if (m.height !== undefined) query.push(`height=${m.height}`)
    if (m.format !== undefined) query.push(`format=${m.format}`)
    if (m.quality !== undefined) query.push(`quality=${m.quality}`)
    if (m.blur !== undefined) query.push(`blur=${m.blur}`)
    return withQuery(`${origin}/${localPath(src, baseURL)}`, query)
  },
} satisfies ImageProvider
