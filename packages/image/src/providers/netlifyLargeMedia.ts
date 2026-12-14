import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageProvider } from "../types.ts"
import { withQuery } from "./shared.ts"

/** Netlify Large Media transforms, `?nf_resize=fit&w=300`, of a file the site serves. `inside` is `fit`; `cover` is `smartcrop`, which needs both sizes, so with one it is `fit`. Large Media has no format or quality. A remote `src` is returned as it is. */
export default {
  formats: [],
  negotiates: false,
  fits: ["cover", "inside"],
  modifiers: [],
  getImage(src, { modifiers: m, baseURL }) {
    if (REMOTE.test(src) || (m.width === undefined && m.height === undefined)) return src
    const crop = m.fit === "cover" && m.width !== undefined && m.height !== undefined
    const query = [`nf_resize=${crop ? "smartcrop" : "fit"}`]
    if (m.width !== undefined) query.push(`w=${m.width}`)
    if (m.height !== undefined) query.push(`h=${m.height}`)
    return withQuery(`${baseURL}${localPath(src, baseURL)}`, query)
  },
} satisfies ImageProvider
