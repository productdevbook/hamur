import type { HamurContext } from "../build/context.ts"
import { scanIcons } from "../build/icons.ts"
import { scanMetadataImages } from "../build/metadata-images.ts"
import { contentType } from "../shared/static.ts"

/** Answers GET and HEAD of the URL of an icon file of `app/` or an Open Graph or Twitter image file; undefined for any other request. */
export function serveIcon(hamur: HamurContext, request: Request): Response | undefined {
  if (request.method !== "GET" && request.method !== "HEAD") return undefined
  const { pathname } = new URL(request.url)
  if (
    !/(?:^|\/)(?:favicon\.ico|(?:apple-)?icon\d*-[0-9a-f]{8}\.\w+|(?:opengraph|twitter)-image-[0-9a-f]{8}\.\w+)$/.test(
      pathname,
    )
  )
    return undefined
  let icons: Array<{ url: string; file: string; bytes: Uint8Array<ArrayBuffer> }>
  try {
    icons = [...scanIcons(hamur), ...scanMetadataImages(hamur)]
  } catch {
    return undefined
  }
  const icon = icons.find(({ url }) => url === pathname)
  if (!icon) return undefined
  return new Response(request.method === "HEAD" ? null : icon.bytes, {
    headers: {
      "content-type": contentType(icon.file),
      "content-length": String(icon.bytes.length),
      "cache-control": "no-cache",
    },
  })
}
