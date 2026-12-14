import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageProvider } from "../types.ts"
import { scaleflexQuery } from "./scaleflex.ts"
import { option, withQuery } from "./shared.ts"

/** Scaleflex Filerobot; `options.origin` is the project's URL, `https://<slug>.filerobot.com` for example. It shares Cloudimage's query, so a `fit` needs both sizes and there is no stretching `fill`. A remote `src` is returned with the query. */
export default {
  formats: ["avif", "webp", "jpeg", "png"],
  negotiates: true,
  fits: ["cover", "contain", "inside", "outside"],
  modifiers: [],
  getImage(src, { modifiers: m, options, baseURL }) {
    const url = REMOTE.test(src) ? src : `${option("filerobot", options, "origin")}/${localPath(src, baseURL)}`
    return withQuery(url, scaleflexQuery(m))
  },
} satisfies ImageProvider
