import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageProvider } from "../types.ts"
import { option } from "./shared.ts"

function level(quality: number): string {
  if (quality <= 25) return "lightest"
  if (quality <= 45) return "lighter"
  if (quality <= 70) return "normal"
  if (quality <= 85) return "better"
  return "best"
}

/** Uploadcare CDN operations; `src` is `/<uuid>/…` or an asset URL; the file name after the uuid is dropped, and the file is served from `options.origin` (default `https://ucarecdn.com`). `-/rotate/` turns counter-clockwise, so `rotate` is sent as 360 minus it; `-/format/` has no AVIF, only `auto` may choose it; the docs do not say which axis `-/flip/` and `-/mirror/` use, so neither is made. The service takes named qualities only: up to 25 is `lightest`, 45 `lighter`, 70 `normal`, 85 `better`, above `best`. */
export default {
  formats: ["webp", "jpeg", "png"],
  negotiates: true,
  fits: ["cover", "inside"],
  modifiers: ["rotate"],
  getImage(src, { modifiers: m, options, baseURL }) {
    const origin = option("uploadcare", options, "origin", "https://ucarecdn.com")
    const uuid = (REMOTE.test(src) ? new URL(src).pathname.slice(1) : localPath(src, baseURL)).split("/")[0]
    const steps: string[] = []
    if (m.rotate !== undefined) steps.push(`rotate/${360 - m.rotate}`)
    if (m.width !== undefined || m.height !== undefined) {
      const size = `${m.width ?? ""}x${m.height ?? ""}`
      steps.push(m.fit === "cover" ? `scale_crop/${size}/center` : `resize/${size}`)
    }
    steps.push(`format/${m.format ?? "auto"}`)
    if (m.quality !== undefined) steps.push(`quality/${level(m.quality)}`)
    return `${origin}/${uuid}/${steps.map((step) => `-/${step}/`).join("")}`
  },
} satisfies ImageProvider
