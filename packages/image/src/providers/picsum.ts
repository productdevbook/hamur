import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageProvider } from "../types.ts"
import { option, withQuery } from "./shared.ts"

const SOURCE = /^(id|seed)\/[^/]+$/

/** Lorem Picsum placeholders; `options.origin` is the service (default `https://picsum.photos`). A local `src` of `id/237` is that image, `seed/name` a random image that stays the same for the seed, anything else a random one. The size is `width` by `height`, and `width` alone makes a square; `height` is sent only with `fit`, and `cover` is the one fit the service makes (it crops). The format is the extension, `webp` or `jpeg`, and `quality` is not taken. `grayscale: true` and `blur` (1 to 10) are its own modifiers. Without a width or a height the `src` is returned as it is. */
export default {
  formats: ["webp", "jpeg"],
  negotiates: false,
  fits: ["cover"],
  modifiers: ["grayscale", "blur"],
  getImage(src, { modifiers: m, options, baseURL }) {
    if (REMOTE.test(src)) return src
    const width = m.width ?? m.height
    if (width === undefined) return src
    const origin = option("picsum", options, "origin", "https://picsum.photos")
    const path = localPath(src, baseURL)
    const parts = SOURCE.test(path) ? [path] : []
    parts.push(String(width))
    if (m.width !== undefined && m.height !== undefined) parts.push(String(m.height))
    const query: string[] = []
    if (m.grayscale === true) query.push("grayscale")
    if (typeof m.blur === "number") query.push(`blur=${Math.min(Math.max(Math.round(m.blur), 1), 10)}`)
    return withQuery(
      `${origin}/${parts.join("/")}${m.format === undefined ? "" : m.format === "jpeg" ? ".jpg" : `.${m.format}`}`,
      query,
    )
  },
} satisfies ImageProvider
