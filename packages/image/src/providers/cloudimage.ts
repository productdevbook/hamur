import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageProvider } from "../types.ts"
import { scaleflexQuery } from "./scaleflex.ts"
import { option, withQuery } from "./shared.ts"

/** Cloudimage. `options.token` names the service host `https://<token>.cloudimg.io`, with `options.apiVersion` after it when set (`v7` for a token made before 2021-10-20); `options.origin` is the whole CDN URL instead of both. A local `src` is read from `options.source`, the image storage's URL or alias, `https://sample.li/images` for example; a remote one follows the CDN URL. A `fit` needs both sizes, and there is no stretching `fill`. Without a format the service serves the best one for the browser. */
export default {
  formats: ["avif", "webp", "jpeg", "png"],
  negotiates: true,
  fits: ["cover", "contain", "inside", "outside"],
  modifiers: [],
  getImage(src, { modifiers: m, options, baseURL }) {
    const version = options.apiVersion
    const cdn =
      typeof options.origin === "string" && options.origin !== ""
        ? options.origin.replace(/\/+$/, "")
        : `https://${option("cloudimage", options, "token")}.cloudimg.io${typeof version === "string" && version !== "" ? `/${version}` : ""}`
    const path = REMOTE.test(src) ? src : `${option("cloudimage", options, "source")}/${localPath(src, baseURL)}`
    return withQuery(`${cdn}/${path}`, scaleflexQuery(m))
  },
} satisfies ImageProvider
