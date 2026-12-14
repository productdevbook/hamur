import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageProvider } from "../types.ts"
import { JPG } from "./shared.ts"

/** EdgeOne Pages' `imageMogr2` operations on the site's own images; `options.origin` is the site's URL (unset: the app's own domain), a remote `src` is returned as it is. `cover` scales to cover the box, then crops it from the centre; `inside` is `thumbnail/<w>x<h>`, `outside` `thumbnail/!<w>x<h>r` and `fill` `thumbnail/<w>x<h>!`. */
export default {
  formats: ["avif", "webp", "jpeg", "png"],
  negotiates: false,
  fits: ["cover", "inside", "outside", "fill"],
  modifiers: ["rotate"],
  getImage(src, { modifiers: m, options, baseURL }) {
    if (REMOTE.test(src)) return src
    const origin = typeof options.origin === "string" ? options.origin.replace(/\/+$/, "") : ""
    const ops: string[] = []
    const { width: w, height: h } = m
    const box = `${w ?? ""}x${h ?? ""}`
    if (w !== undefined || h !== undefined) {
      const both = m.fit !== undefined && w !== undefined && h !== undefined
      if (both && m.fit === "fill") ops.push(`thumbnail/${box}!`)
      else if (both && (m.fit === "outside" || m.fit === "cover")) ops.push(`thumbnail/!${box}r`)
      else ops.push(`thumbnail/${box}`)
      if (both && m.fit === "cover") ops.push("gravity/center", `crop/${box}`)
    }
    if (m.rotate !== undefined) ops.push(`rotate/${m.rotate}`)
    if (m.quality !== undefined) ops.push(`quality/${m.quality}`)
    if (m.format !== undefined) ops.push(`format/${JPG[m.format]}`)
    const url = `${origin}/${localPath(src, baseURL)}`
    return ops.length ? `${url}?imageMogr2/${ops.join("/")}` : url
  },
} satisfies ImageProvider
