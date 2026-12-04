import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageProvider } from "../types.ts"

const BREAKPOINTS: [name: string, width: number][] = [
  ["small", 500],
  ["medium", 750],
  ["large", 1000],
]

/** Strapi's upload plugin has no transform URL; its default responsive breakpoints are `small` (500), `medium` (750) and `large` (1000), and the file of each is the original name with `small_`, `medium_` or `large_` before it, and the smallest one that is at least `width` wide is used. A wider `width`, or none, gives the original. `options.origin` is Strapi's URL for a local `src`. */
export default {
  formats: [],
  negotiates: false,
  fits: [],
  modifiers: [],
  getImage(src, { modifiers: m, options, baseURL }) {
    const origin = typeof options.origin === "string" ? options.origin.replace(/\/+$/, "") : ""
    const url = REMOTE.test(src) ? src : `${origin}/${localPath(src, baseURL)}`
    const breakpoint = m.width === undefined ? undefined : BREAKPOINTS.find(([, width]) => width >= m.width!)
    if (breakpoint === undefined) return url
    const slash = url.lastIndexOf("/")
    return `${url.slice(0, slash + 1)}${breakpoint[0]}_${url.slice(slash + 1)}`
  },
} satisfies ImageProvider
