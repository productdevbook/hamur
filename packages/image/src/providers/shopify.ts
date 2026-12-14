import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageProvider } from "../types.ts"
import { option } from "./shared.ts"
import { setQuery } from "./set-query.ts"

/** The Shopify CDN; `options.origin` is the CDN (default `https://cdn.shopify.com`) and a local `src` is the file's path below it. A remote `src` is the URL the Storefront API gives, and its query (`v=`) stays. The service makes `jpeg` only (a PNG to JPEG conversion; it serves WebP and AVIF by `Accept` on its own), takes `quality` from 10 to 90, never enlarges, and with both sizes `cover` crops to the center (`crop=center`) while any other fit fits inside. */
export default {
  formats: ["jpeg"],
  negotiates: true,
  fits: ["cover", "inside"],
  modifiers: [],
  getImage(src, { modifiers: m, options, baseURL }) {
    const query: string[] = []
    if (m.width !== undefined) query.push(`width=${m.width}`)
    if (m.height !== undefined) query.push(`height=${m.height}`)
    if (m.fit === "cover") query.push("crop=center")
    if (m.format !== undefined) query.push("format=jpg")
    if (m.quality !== undefined) query.push(`quality=${Math.min(Math.max(m.quality, 10), 90)}`)
    const url = REMOTE.test(src)
      ? src
      : `${option("shopify", options, "origin", "https://cdn.shopify.com")}/${localPath(src, baseURL)}`
    return setQuery(url.split("#", 1)[0]!, query)
  },
} satisfies ImageProvider
