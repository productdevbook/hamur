import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageProvider } from "../types.ts"
import { JPG, option, withQuery } from "./shared.ts"

/** The Directus assets endpoint; `options.origin` is the instance's URL and a local `src` is a file id, served from `/assets/<id>`. Beyond the common modifiers: `key` (a stored preset, which replaces every other transform), `withoutEnlargement` and `transforms` (a JSON array of Sharp operations as a string, such as `[["blur",4]]`, which `rotate`, `flip` and `flop` come before). There is no stretching `fill`. A remote `src` gets the same query. */
export default {
  formats: ["avif", "webp", "jpeg", "png"],
  negotiates: false,
  fits: ["cover", "contain", "inside", "outside"],
  modifiers: ["rotate", "flip", "flop", "key", "withoutEnlargement", "transforms"],
  getImage(src, { modifiers: m, options, baseURL }) {
    const url = REMOTE.test(src) ? src : `${option("directus", options, "origin")}/assets/${localPath(src, baseURL)}`
    if (typeof m.key === "string") return withQuery(url, [`key=${encodeURIComponent(m.key)}`])
    const query: string[] = []
    if (m.width !== undefined) query.push(`width=${m.width}`)
    if (m.height !== undefined) query.push(`height=${m.height}`)
    if (m.fit !== undefined && m.fit !== "fill") query.push(`fit=${m.fit}`)
    if (m.format !== undefined) query.push(`format=${JPG[m.format]}`)
    if (m.quality !== undefined) query.push(`quality=${m.quality}`)
    if (m.withoutEnlargement === true) query.push("withoutEnlargement=true")
    const transforms: unknown[] = []
    if (m.rotate !== undefined) transforms.push(["rotate", m.rotate])
    if (m.flip === true) transforms.push(["flip"])
    if (m.flop === true) transforms.push(["flop"])
    if (typeof m.transforms === "string") transforms.push(...(JSON.parse(m.transforms) as unknown[]))
    if (transforms.length) query.push(`transforms=${encodeURIComponent(JSON.stringify(transforms))}`)
    return withQuery(url, query)
  },
} satisfies ImageProvider
