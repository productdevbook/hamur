import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageFit, ImageProvider } from "../types.ts"
import { hex, JPG, option } from "./shared.ts"

const FITS: Partial<Record<ImageFit, string>> = { cover: "c_fill", inside: "c_fit", contain: "c_pad", fill: "c_scale" }

/** Cloudinary; `options.cloudName` is required. A local `src` is a public id of the `upload` type, a remote one is delivered through `fetch`. */
export default {
  formats: ["avif", "webp", "jpeg", "png"],
  negotiates: true,
  fits: ["cover", "inside", "contain", "fill"],
  modifiers: ["rotate", "flip", "flop", "background", "blur"],
  getImage(src, { modifiers: m, options, baseURL }) {
    const cloud = option("cloudinary", options, "cloudName")
    const origin = option("cloudinary", options, "origin", "https://res.cloudinary.com")
    const steps = [`f_${m.format === undefined ? "auto" : JPG[m.format]}`]
    if (m.fit !== undefined) steps.push(FITS[m.fit]!)
    if (m.width !== undefined) steps.push(`w_${m.width}`)
    if (m.height !== undefined) steps.push(`h_${m.height}`)
    if (m.quality !== undefined) steps.push(`q_${m.quality}`)
    const angle = [
      m.flip === true ? "vflip" : "",
      m.flop === true ? "hflip" : "",
      m.rotate === undefined ? "" : String(m.rotate),
    ].filter(Boolean)
    if (angle.length) steps.push(`a_${angle.join(".")}`)
    if (m.background !== undefined) {
      const color = hex(m.background)
      steps.push(`b_${color === m.background ? color : `rgb:${color}`}`)
    }
    if (m.blur !== undefined) steps.push(`e_blur:${m.blur}`)
    const transformation = steps.join(",")
    if (!REMOTE.test(src)) return `${origin}/${cloud}/image/upload/${transformation}/${localPath(src, baseURL)}`
    return `${origin}/${cloud}/image/fetch/${transformation}/${src.includes("?") ? encodeURIComponent(src) : src}`
  },
} satisfies ImageProvider
