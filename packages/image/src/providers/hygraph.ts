import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageFit, ImageProvider } from "../types.ts"
import { JPG, option } from "./shared.ts"

const FITS: Partial<Record<ImageFit, string>> = { cover: "crop", inside: "clip", fill: "scale" }

/** Hygraph assets; `options.origin` is the project's asset URL with the environment id, `https://eu-central-1-shared-euc1-02.graphassets.com/<environment>` for example, and a local `src` is the asset's handle. A remote `src` is an asset URL, its last segment being the handle. The operations go between the environment id and the handle; without a format `auto_image` lets the service pick one. `quality` is sent with a format only. */
export default {
  formats: ["avif", "webp", "jpeg", "png"],
  negotiates: true,
  fits: ["cover", "inside", "fill"],
  modifiers: [],
  getImage(src, { modifiers: m, options, baseURL }) {
    let base: string
    let handle: string
    if (REMOTE.test(src)) {
      const path = src.split(/[?#]/, 1)[0]!.replace(/\/+$/, "")
      base = path.slice(0, path.lastIndexOf("/"))
      handle = path.slice(path.lastIndexOf("/") + 1)
    } else {
      base = option("hygraph", options, "origin")
      handle = localPath(src, baseURL).split("/").pop()!
    }
    const steps: string[] = []
    const resize: string[] = []
    if (m.fit !== undefined) resize.push(`fit:${FITS[m.fit]}`)
    if (m.width !== undefined) resize.push(`width:${m.width}`)
    if (m.height !== undefined) resize.push(`height:${m.height}`)
    if (resize.length) steps.push(`resize=${resize.join(",")}`)
    if (m.format !== undefined && m.quality !== undefined) steps.push(`quality=value:${m.quality}`)
    steps.push(m.format === undefined ? "auto_image" : `output=format:${JPG[m.format]}`)
    return `${base}/${steps.join("/")}/${handle}`
  },
} satisfies ImageProvider
