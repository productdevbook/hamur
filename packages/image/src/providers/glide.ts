import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageFit, ImageProvider } from "../types.ts"
import { hex, JPG, option, withQuery } from "./shared.ts"

const FITS: Partial<Record<ImageFit, string>> = { cover: "crop", inside: "contain", contain: "fill", fill: "stretch" }

/** A Glide server (League Glide); `options.origin` is its URL and is unset when it serves the app's own domain. A remote `src` gets the query as it is. `fit=contain` there is `inside`, `fit=fill` is `contain` and `fit=stretch` is `fill`. Unsigned URLs only: a signing key would reach every browser, so the server must not require one. */
export default {
  formats: ["avif", "webp", "jpeg", "png"],
  negotiates: false,
  fits: ["cover", "inside", "contain", "fill"],
  modifiers: ["flip", "flop", "background", "blur"],
  getImage(src, { modifiers: m, options, baseURL }) {
    const query: string[] = []
    if (m.width !== undefined) query.push(`w=${m.width}`)
    if (m.height !== undefined) query.push(`h=${m.height}`)
    if (m.fit !== undefined) query.push(`fit=${FITS[m.fit]}`)
    if (m.format !== undefined) query.push(`fm=${JPG[m.format]}`)
    if (m.quality !== undefined) query.push(`q=${m.quality}`)
    if (m.flip === true || m.flop === true)
      query.push(`flip=${m.flip === true && m.flop === true ? "both" : m.flip === true ? "v" : "h"}`)
    if (m.background !== undefined) query.push(`bg=${hex(m.background)}`)
    if (m.blur !== undefined) query.push(`blur=${m.blur}`)
    if (REMOTE.test(src)) return withQuery(src, query)
    const origin = options.origin === undefined ? "" : option("glide", options, "origin")
    return withQuery(
      origin === "" ? `${baseURL}${localPath(src, baseURL)}` : `${origin}/${localPath(src, baseURL)}`,
      query,
    )
  },
} satisfies ImageProvider
