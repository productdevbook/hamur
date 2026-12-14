import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageProvider } from "../types.ts"
import { option } from "./shared.ts"

const STREAM = /^(https:\/\/[^/]+\.stream\.prepr\.io)\/(.*)$/i

/** Prepr assets; `options.projectName` is the project's, `https://<projectName>.stream.prepr.io`. A local `src` is the file below it, a remote one an asset URL of a Prepr stream (any other is returned as it is). The operations are `w_`, `h_` and `q_`, joined by commas, before the file. Its docs name no output format, so none is asked for; `cover` is `c_centre`, a crop to both sizes. */
export default {
  formats: [],
  negotiates: false,
  fits: ["cover"],
  modifiers: [],
  getImage(src, { modifiers: m, options, baseURL }) {
    let origin: string
    let file: string
    if (REMOTE.test(src)) {
      const match = STREAM.exec(src.split(/[?#]/, 1)[0]!)
      if (match === null) return src
      origin = match[1]!
      file = match[2]!
    } else {
      origin = `https://${option("prepr", options, "projectName")}.stream.prepr.io`
      file = localPath(src, baseURL)
    }
    const steps: string[] = []
    if (m.width !== undefined) steps.push(`w_${m.width}`)
    if (m.height !== undefined) steps.push(`h_${m.height}`)
    if (m.fit === "cover") steps.push("c_centre")
    if (m.quality !== undefined) steps.push(`q_${m.quality}`)
    return `${origin}/${steps.length ? `${steps.join(",")}/` : ""}${file}`
  },
} satisfies ImageProvider
