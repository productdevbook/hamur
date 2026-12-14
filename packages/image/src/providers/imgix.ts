import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageFit, ImageProvider } from "../types.ts"
import { hex, JPG, option, withQuery } from "./shared.ts"

const FITS: Partial<Record<ImageFit, string>> = { cover: "crop", inside: "clip", contain: "fill", fill: "scale" }

/** Imgix; `rot` turns counter-clockwise, so `rotate` is sent as 360 minus it; `options.origin` is the source's domain, `https://assets.imgix.net` for example. A remote `src` is a web proxy source: the whole URL, encoded, is the path. */
export default {
  formats: ["avif", "webp", "jpeg", "png"],
  negotiates: true,
  fits: ["cover", "inside", "contain", "fill"],
  modifiers: ["rotate", "flip", "flop", "background", "blur"],
  getImage(src, { modifiers: m, options, baseURL }) {
    const origin = option("imgix", options, "origin")
    const query: string[] = []
    if (m.width !== undefined) query.push(`w=${m.width}`)
    if (m.height !== undefined) query.push(`h=${m.height}`)
    if (m.fit !== undefined) query.push(`fit=${FITS[m.fit]}`)
    query.push(m.format === undefined ? "auto=format" : `fm=${JPG[m.format]}`)
    if (m.quality !== undefined) query.push(`q=${m.quality}`)
    if (m.rotate !== undefined) query.push(`rot=${360 - m.rotate}`)
    if (m.flip === true || m.flop === true)
      query.push(`flip=${m.flop === true ? "h" : ""}${m.flip === true ? "v" : ""}`)
    if (m.background !== undefined) query.push(`bg=${hex(m.background)}`)
    if (m.blur !== undefined) query.push(`blur=${m.blur}`)
    return withQuery(`${origin}/${REMOTE.test(src) ? encodeURIComponent(src) : localPath(src, baseURL)}`, query)
  },
} satisfies ImageProvider
