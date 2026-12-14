import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageProvider } from "../types.ts"
import { option } from "./shared.ts"

const MAX_SIZE = 460

/** GitHub avatars; `src` is the user name, `nuxt` for example, and `options.origin` the host (default `https://avatars.githubusercontent.com`). An avatar is a square of 1 to 460 pixels, so the larger of `width` and `height` is its size and 460 stands in when neither is set. A remote `src` is returned as it is. */
export default {
  formats: [],
  negotiates: false,
  fits: [],
  modifiers: [],
  getImage(src, { modifiers: m, options, baseURL }) {
    if (REMOTE.test(src)) return src
    const origin = option("github", options, "origin", "https://avatars.githubusercontent.com")
    const size = Math.min(Math.max(m.width ?? 0, m.height ?? 0) || MAX_SIZE, MAX_SIZE)
    return `${origin}/${localPath(src, baseURL)}?v=4&s=${size}`
  },
} satisfies ImageProvider
