import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageFit, ImageProvider } from "../types.ts"
import { JPG, option, withQuery } from "./shared.ts"

const FITS: Partial<Record<ImageFit, string>> = {
  cover: "m_fill",
  inside: "m_lfit",
  outside: "m_mfit",
  contain: "m_pad",
  fill: "m_fixed",
}

/** Alibaba Cloud CDN image editing; `options.origin` is the accelerated domain. The operations are one `image_process` query, in the order resize, rotate, quality, format. `quality` is the absolute `Q_`, and `rotate` turns clockwise. The service has no flip and serves the original format when none is asked for. A remote `src` is returned as it is. */
export default {
  formats: ["webp", "jpeg", "png"],
  negotiates: false,
  fits: ["cover", "inside", "outside", "contain", "fill"],
  modifiers: ["rotate"],
  getImage(src, { modifiers: m, options, baseURL }) {
    if (REMOTE.test(src)) return src
    const origin = option("aliyun", options, "origin")
    const steps: string[] = []
    if (m.width !== undefined || m.height !== undefined) {
      const resize = ["resize"]
      if (m.fit !== undefined && m.width !== undefined && m.height !== undefined) resize.push(FITS[m.fit]!)
      if (m.width !== undefined) resize.push(`w_${m.width}`)
      if (m.height !== undefined) resize.push(`h_${m.height}`)
      steps.push(resize.join(","))
    }
    if (m.rotate !== undefined) steps.push(`rotate,${m.rotate}`)
    if (m.quality !== undefined) steps.push(`quality,Q_${m.quality}`)
    if (m.format !== undefined) steps.push(`format,${JPG[m.format]}`)
    return withQuery(`${origin}/${localPath(src, baseURL)}`, steps.length ? [`image_process=${steps.join("/")}`] : [])
  },
} satisfies ImageProvider
