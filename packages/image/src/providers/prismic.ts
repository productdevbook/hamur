import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageFit, ImageProvider } from "../types.ts"
import { hex, JPG, option } from "./shared.ts"
import { setQuery } from "./set-query.ts"

const FITS: Partial<Record<ImageFit, string>> = { cover: "crop", inside: "clip", contain: "fill", fill: "scale" }

/** Prismic's image CDN, which takes imgix's parameters; `options.origin` is the CDN (default `https://images.prismic.io`) and a local `src` is `<repository>/<file>` below it. The query a Prismic URL already has (the editor's `rect`, `auto`) stays, and only the keys this provider sets are replaced. `rot` there turns counter-clockwise, so `rotate` is sent as 360 minus it. */
export default {
  formats: ["avif", "webp", "jpeg", "png"],
  negotiates: true,
  fits: ["cover", "inside", "contain", "fill"],
  modifiers: ["rotate", "flip", "flop", "background", "blur"],
  getImage(src, { modifiers: m, options, baseURL }) {
    const query: string[] = []
    if (m.width !== undefined) query.push(`w=${m.width}`)
    if (m.height !== undefined) query.push(`h=${m.height}`)
    if (m.fit !== undefined) query.push(`fit=${FITS[m.fit]}`)
    query.push(m.format === undefined ? "auto=compress,format" : `fm=${JPG[m.format]}`)
    if (m.quality !== undefined) query.push(`q=${m.quality}`)
    if (m.rotate !== undefined) query.push(`rot=${360 - m.rotate}`)
    if (m.flip === true || m.flop === true)
      query.push(`flip=${m.flop === true ? "h" : ""}${m.flip === true ? "v" : ""}`)
    if (m.background !== undefined) query.push(`bg=${hex(m.background)}`)
    if (m.blur !== undefined) query.push(`blur=${m.blur}`)
    const url = REMOTE.test(src)
      ? src
      : `${option("prismic", options, "origin", "https://images.prismic.io")}/${localPath(src, baseURL)}`
    return setQuery(url.split("#", 1)[0]!, query)
  },
} satisfies ImageProvider
