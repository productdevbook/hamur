import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageProvider } from "../types.ts"
import { option } from "./shared.ts"

/** The Storyblok Image Service, which takes the operations after `/m/` on the asset's own URL; a local `src` is the asset's path below `options.origin` (default `https://a.storyblok.com`). A size has `0` for the side left open, and `fit-in` there is `inside`. */
export default {
  formats: ["avif", "webp", "jpeg", "png"],
  negotiates: false,
  fits: ["cover", "inside"],
  modifiers: [],
  getImage(src, { modifiers: m, options, baseURL }) {
    const asset = REMOTE.test(src)
      ? src
      : `${option("storyblok", options, "origin", "https://a.storyblok.com")}/${localPath(src, baseURL)}`
    const operations: string[] = []
    if (m.width !== undefined || m.height !== undefined)
      operations.push(`${m.fit === "inside" ? "fit-in/" : ""}${m.width ?? 0}x${m.height ?? 0}`)
    const filters: string[] = []
    if (m.format !== undefined) filters.push(`format(${m.format})`)
    if (m.quality !== undefined) filters.push(`quality(${m.quality})`)
    if (filters.length) operations.push(`filters:${filters.join(":")}`)
    return `${asset}/m/${operations.join("/")}`
  },
} satisfies ImageProvider
