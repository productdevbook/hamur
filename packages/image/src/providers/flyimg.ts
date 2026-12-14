import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageProvider } from "../types.ts"
import { JPG, option } from "./shared.ts"

/** Flyimg; `options.origin` is the server, which fetches the source itself, so a local `src` is read from `options.sourceURL`, the public URL of the app. The URL is `<origin>/upload/<options>/<source URL>`, `-` standing for no options; `options.processType` `path` has the service answer with the cached file's path as text. `contain` and `inside` are what it does with both sizes, `cover` is `c_1` and `fill` is `par_0`; `outside` is not made. It keeps the source's format unless `o_` names one. Behind nginx, `merge_slashes off` keeps the `https://` of the source. */
export default {
  formats: ["avif", "webp", "jpeg", "png"],
  negotiates: false,
  fits: ["cover", "contain", "inside", "fill"],
  modifiers: ["rotate"],
  getImage(src, { modifiers: m, options, baseURL }) {
    const origin = option("flyimg", options, "origin")
    const type = options.processType === "path" ? "path" : "upload"
    const source = REMOTE.test(src) ? src : `${option("flyimg", options, "sourceURL")}/${localPath(src, baseURL)}`
    const steps: string[] = []
    if (m.width !== undefined) steps.push(`w_${m.width}`)
    if (m.height !== undefined) steps.push(`h_${m.height}`)
    if (m.quality !== undefined) steps.push(`q_${m.quality}`)
    if (m.format !== undefined) steps.push(`o_${JPG[m.format]}`)
    if (m.rotate !== undefined) steps.push(`r_${m.rotate}`)
    if (m.fit === "cover") steps.push("c_1")
    if (m.fit === "fill") steps.push("par_0")
    return `${origin}/${type}/${steps.length ? steps.join(",") : "-"}/${source}`
  },
} satisfies ImageProvider
