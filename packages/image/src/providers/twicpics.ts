import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageFit, ImageProvider } from "../types.ts"
import { hex, option, withQuery } from "./shared.ts"

const FITS: Partial<Record<ImageFit, string>> = { cover: "cover", inside: "contain", fill: "resize" }

/** TwicPics; `options.origin` is the domain, `https://demo.twic.pics` for example. `contain` there fits inside without padding, so it is `inside`; a fit needs both sizes, else `resize=<width>`. `flip=y` mirrors vertically. A remote `src` gets the `twic` query as it is. */
export default {
  formats: ["avif", "webp", "jpeg", "png"],
  negotiates: true,
  fits: ["cover", "inside", "fill"],
  modifiers: ["rotate", "flip", "flop", "background"],
  getImage(src, { modifiers: m, options, baseURL }) {
    const steps = ["v1"]
    if (m.rotate !== undefined) steps.push(`turn=${m.rotate}`)
    if (m.flip === true || m.flop === true)
      steps.push(`flip=${m.flip === true && m.flop === true ? "both" : m.flip === true ? "y" : "x"}`)
    if (m.fit !== undefined && m.width !== undefined && m.height !== undefined)
      steps.push(`${FITS[m.fit]}=${m.width}x${m.height}`)
    else if (m.width !== undefined) steps.push(`resize=${m.width}`)
    if (m.format !== undefined) steps.push(`output=${m.format}`)
    if (m.quality !== undefined) steps.push(`quality=${m.quality}`)
    if (m.background !== undefined) steps.push(`background=${hex(m.background)}`)
    const url = REMOTE.test(src) ? src : `${option("twicpics", options, "origin")}/${localPath(src, baseURL)}`
    return withQuery(url, steps.length > 1 ? [`twic=${steps.join("/")}`] : [])
  },
} satisfies ImageProvider
