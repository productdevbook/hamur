import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageFit, ImageProvider } from "../types.ts"
import { JPG, option, withQuery } from "./shared.ts"

const FITS: Partial<Record<ImageFit, string>> = { cover: "fill", inside: "fit", fill: "ignore" }

/** Sirv dynamic imaging; `options.origin` is the account's domain, `https://demo.sirv.com` for example. `scale.option=fit` there is `inside` and `fill` is `cover`; `rotate` takes -180 to 180, so 270 is sent as -90. A remote `src` gets the query as it is. */
export default {
  formats: ["webp", "jpeg", "png"],
  negotiates: true,
  fits: ["cover", "inside", "fill"],
  modifiers: ["rotate", "flip", "flop"],
  getImage(src, { modifiers: m, options, baseURL }) {
    const query: string[] = []
    if (m.width !== undefined) query.push(`w=${m.width}`)
    if (m.height !== undefined) query.push(`h=${m.height}`)
    if (m.fit !== undefined) query.push(`scale.option=${FITS[m.fit]}`)
    if (m.format !== undefined) query.push(`format=${JPG[m.format]}`)
    if (m.quality !== undefined) query.push(`q=${m.quality}`)
    if (m.rotate !== undefined) query.push(`rotate=${m.rotate === 270 ? -90 : m.rotate}`)
    if (m.flip === true) query.push("flip=true")
    if (m.flop === true) query.push("flop=true")
    const url = REMOTE.test(src) ? src : `${option("sirv", options, "origin")}/${localPath(src, baseURL)}`
    return withQuery(url, query)
  },
} satisfies ImageProvider
