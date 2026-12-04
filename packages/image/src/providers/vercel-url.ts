import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageProvider } from "../types.ts"

/** Vercel's image optimisation, which refuses a width outside `images.sizes` and needs a quality; `widths` is `image.widths`, sorted. */
export function createVercelProvider(widths: readonly number[]): ImageProvider {
  return {
    formats: [],
    negotiates: true,
    fits: [],
    modifiers: [],
    getImage(src, { modifiers: m, baseURL }) {
      if (m.width === undefined || widths.length === 0) return src
      const width = widths.find((allowed) => allowed >= m.width!) ?? widths[widths.length - 1]!
      const url = REMOTE.test(src) ? src : `${baseURL}${localPath(src, baseURL)}`
      return `/_vercel/image?url=${encodeURIComponent(url)}&w=${width}&q=${m.quality ?? 75}`
    },
  }
}
