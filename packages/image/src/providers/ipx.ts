import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageProvider } from "../types.ts"
import { hex, JPG, option } from "./shared.ts"

/** An IPX server the app runs; `options.origin` is its URL. A local `src` is its path below the source dir, a remote one the URL IPX's `http` storage takes (its `domains` allowlist). */
export default {
  formats: ["avif", "webp", "jpeg", "png"],
  negotiates: false,
  fits: ["cover", "contain", "fill", "inside", "outside"],
  modifiers: ["rotate", "flip", "flop", "background", "blur"],
  getImage(src, { modifiers: m, options, baseURL }) {
    const origin = option("ipx", options, "origin")
    const steps: string[] = []
    if (m.width !== undefined && m.height !== undefined) steps.push(`s_${m.width}x${m.height}`)
    else if (m.width !== undefined) steps.push(`w_${m.width}`)
    else if (m.height !== undefined) steps.push(`h_${m.height}`)
    if (m.fit !== undefined) steps.push(`fit_${m.fit}`)
    if (m.format !== undefined) steps.push(`f_${JPG[m.format]}`)
    if (m.quality !== undefined) steps.push(`q_${m.quality}`)
    if (m.rotate !== undefined) steps.push(`rotate_${m.rotate}`)
    if (m.flip === true) steps.push("flip")
    if (m.flop === true) steps.push("flop")
    if (m.background !== undefined) steps.push(`b_${hex(m.background)}`)
    if (m.blur !== undefined) steps.push(`blur_${m.blur}`)
    const id = REMOTE.test(src) ? src : localPath(src, baseURL)
    return `${origin}/${steps.length ? steps.join(",") : "_"}/${id}`
  },
} satisfies ImageProvider
