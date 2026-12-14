import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageFit, ImageProvider } from "../types.ts"
import { hex, JPG, option, withQuery } from "./shared.ts"

const FITS: Partial<Record<ImageFit, string>> = { cover: "crop", inside: "clip", contain: "fill", fill: "scale" }

/** The Sanity image pipeline; a local `src` is a file name below `options.projectId` and `options.dataset` (default `production`), a remote one is the asset URL. No AVIF there. */
export default {
  formats: ["webp", "jpeg", "png"],
  negotiates: true,
  fits: ["cover", "inside", "contain", "fill"],
  modifiers: ["rotate", "flip", "flop", "background"],
  getImage(src, { modifiers: m, options, baseURL }) {
    const query: string[] = []
    if (m.width !== undefined) query.push(`w=${m.width}`)
    if (m.height !== undefined) query.push(`h=${m.height}`)
    if (m.fit !== undefined) query.push(`fit=${FITS[m.fit]}`)
    query.push(m.format === undefined ? "auto=format" : `fm=${JPG[m.format]}`)
    if (m.quality !== undefined) query.push(`q=${m.quality}`)
    if (m.rotate !== undefined) query.push(`or=${m.rotate}`)
    if (m.flip === true || m.flop === true)
      query.push(`flip=${m.flop === true ? "h" : ""}${m.flip === true ? "v" : ""}`)
    if (m.background !== undefined) query.push(`bg=${hex(m.background)}`)
    if (REMOTE.test(src)) return withQuery(src, query)
    const origin = option("sanity", options, "origin", "https://cdn.sanity.io")
    const project = option("sanity", options, "projectId")
    const dataset = option("sanity", options, "dataset", "production")
    return withQuery(`${origin}/images/${project}/${dataset}/${localPath(src, baseURL)}`, query)
  },
} satisfies ImageProvider
