import { localPath, REMOTE } from "../runtime/source.ts"
import type { ImageFit, ImageProvider } from "../types.ts"
import { option } from "./shared.ts"

const FITS: Partial<Record<ImageFit, string>> = { cover: "cover", inside: "contain", contain: "pad" }

/** Cloudflare Images delivery with flexible variants, which the account must have turned on; `options.accountHash` is required. `src` is the image id; a remote `src` is returned as it is. `fit=contain` there is `inside` and `fit=pad` is `contain`. */
export default {
  formats: ["avif", "webp", "jpeg", "png"],
  negotiates: true,
  fits: ["cover", "inside", "contain"],
  modifiers: [],
  getImage(src, { modifiers: m, options, baseURL }) {
    if (REMOTE.test(src)) return src
    const hash = option("cloudflareImages", options, "accountHash")
    const origin = option("cloudflareImages", options, "origin", "https://imagedelivery.net")
    const variant: string[] = []
    if (m.width !== undefined) variant.push(`width=${m.width}`)
    if (m.height !== undefined) variant.push(`height=${m.height}`)
    if (m.fit !== undefined) variant.push(`fit=${FITS[m.fit]}`)
    if (m.quality !== undefined) variant.push(`quality=${m.quality}`)
    variant.push(`format=${m.format ?? "auto"}`)
    return `${origin}/${hash}/${localPath(src, baseURL)}/${variant.join(",")}`
  },
} satisfies ImageProvider
