import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageFit, ImageProvider } from "../types.ts"
import { hex, JPG, option } from "./shared.ts"

const FITS: Partial<Record<ImageFit, string>> = { cover: "fill", inside: "fit", fill: "force" }

/** imgproxy's unsigned `/insecure/` URLs: a signing key would reach every browser, so the service must restrict its sources (`IMGPROXY_ALLOWED_SOURCES`). `options.origin` is the service's URL; a local `src` is read as `local:///<path>`. Without a format the service decides from `Accept` when its WebP and AVIF detection is on. */
export default {
  formats: ["avif", "webp", "jpeg", "png"],
  negotiates: true,
  fits: ["cover", "inside", "fill"],
  modifiers: ["rotate", "background", "blur"],
  getImage(src, { modifiers: m, options, baseURL }) {
    const origin = option("imgproxy", options, "origin")
    const steps: string[] = []
    if (m.fit !== undefined) steps.push(`rs:${FITS[m.fit]}:${m.width ?? 0}:${m.height ?? 0}`)
    else if (m.width !== undefined) steps.push(`w:${m.width}`)
    if (m.quality !== undefined) steps.push(`q:${m.quality}`)
    if (m.format !== undefined) steps.push(`f:${JPG[m.format]}`)
    if (m.rotate !== undefined) steps.push(`rot:${m.rotate}`)
    if (m.background !== undefined) steps.push(`bg:${hex(m.background)}`)
    if (m.blur !== undefined) steps.push(`bl:${m.blur}`)
    const source = REMOTE.test(src) ? src.replace(/[%?@]/g, encodeURIComponent) : `local:///${localPath(src, baseURL)}`
    return `${origin}/insecure/${steps.length ? `${steps.join("/")}/` : ""}plain/${source}`
  },
} satisfies ImageProvider
