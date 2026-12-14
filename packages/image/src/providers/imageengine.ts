import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageFit, ImageProvider } from "../types.ts"
import { JPG, option, withQuery } from "./shared.ts"

const FITS: Partial<Record<ImageFit, string>> = {
  cover: "cropbox",
  inside: "box",
  contain: "letterbox",
  fill: "stretch",
}

/** ImageEngine; `options.origin` is the delivery address, `https://xxxxx.imgeng.in` for example. The directives follow `imgeng=/` in the query. A remote `src` gets the query as it is. ImageEngine has no quality, only compression, so `quality` is sent as `cmpr_` of 100 minus it; the service picks format and compression from the device when they are not sent. `m_box` there is `inside`, `m_cropbox` is `cover`, `m_letterbox` is `contain` and `m_stretch` is `fill`. */
export default {
  formats: ["avif", "webp", "jpeg", "png"],
  negotiates: true,
  fits: ["cover", "inside", "contain", "fill"],
  modifiers: [],
  getImage(src, { modifiers: m, options, baseURL }) {
    const directives: string[] = []
    if (m.width !== undefined) directives.push(`w_${m.width}`)
    if (m.height !== undefined) directives.push(`h_${m.height}`)
    if (m.fit !== undefined) directives.push(`m_${FITS[m.fit]}`)
    if (m.format !== undefined) directives.push(`f_${JPG[m.format]}`)
    if (m.quality !== undefined) directives.push(`cmpr_${100 - m.quality}`)
    const query = directives.length ? [`imgeng=/${directives.join("/")}`] : []
    if (REMOTE.test(src)) return withQuery(src, query)
    return withQuery(`${option("imageengine", options, "origin")}/${localPath(src, baseURL)}`, query)
  },
} satisfies ImageProvider
