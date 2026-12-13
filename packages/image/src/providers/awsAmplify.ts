import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageProvider } from "../types.ts"

/** The AWS Amplify Hosting image optimisation at `/_amplify/image`, which takes `url`, `w` and `q` only and picks the format from `Accept`. It refuses a width outside the sizes of the deployment and a remote host outside its allowed domains; without a width the `src` is returned as it is. */
export default {
  formats: [],
  negotiates: true,
  fits: [],
  modifiers: [],
  getImage(src, { modifiers: m, baseURL }) {
    if (m.width === undefined) return src
    const url = REMOTE.test(src) ? src : `${baseURL}${localPath(src, baseURL)}`
    return `/_amplify/image?url=${encodeURIComponent(url)}&w=${m.width}&q=${m.quality ?? 75}`
  },
} satisfies ImageProvider
