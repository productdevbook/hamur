import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageProvider } from "../types.ts"
import { option, withQuery } from "./shared.ts"

/** Caisy asset delivery; `options.origin` is the asset host (default `https://assets.caisy.io`), which a local `src` is a path of. The service resizes with `w` and `h` and sets `q`; the docs name no other operation. */
export default {
  formats: [],
  negotiates: false,
  fits: [],
  modifiers: [],
  getImage(src, { modifiers: m, options, baseURL }) {
    const query: string[] = []
    if (m.width !== undefined) query.push(`w=${m.width}`)
    if (m.height !== undefined) query.push(`h=${m.height}`)
    if (m.quality !== undefined) query.push(`q=${m.quality}`)
    const url = REMOTE.test(src)
      ? src
      : `${option("caisy", options, "origin", "https://assets.caisy.io")}/${localPath(src, baseURL)}`
    return withQuery(url, query)
  },
} satisfies ImageProvider
