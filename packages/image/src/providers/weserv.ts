import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageProvider } from "../types.ts"
import { hex, JPG, option } from "./shared.ts"

/** images.weserv.nl; `options.origin` is the service (default `https://wsrv.nl`) and `options.sourceURL` the public URL of the app, which a local `src` is read from. */
export default {
  formats: ["webp", "jpeg", "png"],
  negotiates: false,
  fits: ["cover", "contain", "fill", "inside", "outside"],
  modifiers: ["rotate", "flip", "flop", "background", "blur"],
  getImage(src, { modifiers: m, options, baseURL }) {
    const origin = option("weserv", options, "origin", "https://wsrv.nl")
    const source = REMOTE.test(src) ? src : `${option("weserv", options, "sourceURL")}/${localPath(src, baseURL)}`
    const query = [`url=${encodeURIComponent(source)}`]
    if (m.width !== undefined) query.push(`w=${m.width}`)
    if (m.height !== undefined) query.push(`h=${m.height}`)
    if (m.fit !== undefined) query.push(`fit=${m.fit}`)
    if (m.format !== undefined) query.push(`output=${JPG[m.format]}`)
    if (m.quality !== undefined) query.push(`q=${m.quality}`)
    if (m.rotate !== undefined) query.push(`ro=${m.rotate}`)
    if (m.flip === true) query.push("flip")
    if (m.flop === true) query.push("flop")
    if (m.background !== undefined) query.push(`bg=${hex(m.background)}`)
    if (m.blur !== undefined) query.push(`blur=${m.blur}`)
    return `${origin}/?${query.join("&")}`
  },
} satisfies ImageProvider
