import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageFit, ImageProvider } from "../types.ts"
import { option, withQuery } from "./shared.ts"

const FITS: Partial<Record<ImageFit, string>> = { cover: "cover", inside: "contain", fill: "fill" }
const OBJECT = "/storage/v1/object/public/"
const RENDER = "/storage/v1/render/image/public/"

/** Supabase Storage image transformations of a public bucket; `options.origin` is the project's URL (`https://<project>.supabase.co`) and a local `src` is `/<bucket>/<path>`. A remote `src` of the object route is moved to the render route. The service picks WebP from `Accept`, and `resize=contain` there is `inside`. */
export default {
  formats: [],
  negotiates: true,
  fits: ["cover", "inside", "fill"],
  modifiers: [],
  getImage(src, { modifiers: m, options, baseURL }) {
    const query: string[] = []
    if (m.width !== undefined) query.push(`width=${m.width}`)
    if (m.height !== undefined) query.push(`height=${m.height}`)
    if (m.fit !== undefined) query.push(`resize=${FITS[m.fit]}`)
    if (m.quality !== undefined) query.push(`quality=${m.quality}`)
    const url = REMOTE.test(src)
      ? src.replace(OBJECT, RENDER)
      : `${option("supabase", options, "origin")}${RENDER}${localPath(src, baseURL)}`
    return withQuery(url, query)
  },
} satisfies ImageProvider
