import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageFit, ImageProvider } from "../types.ts"
import { hex, JPG, option, withQuery } from "./shared.ts"

const FITS: Partial<Record<ImageFit, string>> = {
  cover: "c-maintain_ratio",
  inside: "c-at_max",
  outside: "c-at_least",
  contain: "cm-pad_resize",
  fill: "c-force",
}

/** ImageKit; `options.origin` is the URL endpoint, `https://ik.imagekit.io/your_id` for example. A remote `src` follows the endpoint as a web proxy source. */
export default {
  formats: ["avif", "webp", "jpeg", "png"],
  negotiates: true,
  fits: ["cover", "inside", "outside", "contain", "fill"],
  modifiers: ["rotate", "background", "blur"],
  getImage(src, { modifiers: m, options, baseURL }) {
    const origin = option("imagekit", options, "origin")
    const steps: string[] = []
    if (m.width !== undefined) steps.push(`w-${m.width}`)
    if (m.height !== undefined) steps.push(`h-${m.height}`)
    if (m.fit !== undefined) steps.push(FITS[m.fit]!)
    steps.push(`f-${m.format === undefined ? "auto" : JPG[m.format]}`)
    if (m.quality !== undefined) steps.push(`q-${m.quality}`)
    if (m.rotate !== undefined) steps.push(`rt-${m.rotate}`)
    if (m.background !== undefined) steps.push(`bg-${hex(m.background).toUpperCase()}`)
    if (m.blur !== undefined) steps.push(`bl-${m.blur}`)
    return withQuery(`${origin}/${REMOTE.test(src) ? src : localPath(src, baseURL)}`, [`tr=${steps.join(",")}`])
  },
} satisfies ImageProvider
