import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageFit, ImageProvider } from "../types.ts"
import { hex, JPG, option, withQuery } from "./shared.ts"

const FITS: Record<ImageFit, string> = {
  cover: "crop",
  inside: "fit",
  contain: "fill",
  fill: "stretch",
  outside: "min",
}

/** Gumlet; `options.origin` is the source's domain, `https://demo.gumlet.io` for example. A remote `src` gets the query as it is. `mode=fit` there is `inside`, `mode=fill` is `contain` (padded), `mode=stretch` is `fill` and `mode=min` is `outside`. Without a format, `format=auto` lets the service pick one. */
export default {
  formats: ["avif", "webp", "jpeg", "png"],
  negotiates: true,
  fits: ["cover", "inside", "contain", "fill", "outside"],
  modifiers: ["background"],
  getImage(src, { modifiers: m, options, baseURL }) {
    const query: string[] = []
    if (m.width !== undefined) query.push(`w=${m.width}`)
    if (m.height !== undefined) query.push(`h=${m.height}`)
    if (m.fit !== undefined) query.push(`mode=${FITS[m.fit]}`)
    query.push(`format=${m.format === undefined ? "auto" : JPG[m.format]}`)
    if (m.quality !== undefined) query.push(`q=${m.quality}`)
    if (m.background !== undefined) query.push(`bg=${hex(m.background)}`)
    if (REMOTE.test(src)) return withQuery(src, query)
    return withQuery(`${option("gumlet", options, "origin")}/${localPath(src, baseURL)}`, query)
  },
} satisfies ImageProvider
