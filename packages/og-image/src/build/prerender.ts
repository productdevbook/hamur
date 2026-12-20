import { join } from "node:path"
import { emitPublicAsset, type HamurContext } from "hamur/kit"
import { decodePrerenderImage, OG_HEADER, type PrerenderImage } from "../raster/job.ts"
import { createWebViewPool, type Serve, type WebViewOptions } from "../raster/webview.ts"
import { IMAGE_PREFIX } from "../url.ts"
import type { FontSource } from "./fonts.ts"

/** Answers a request of the image from the files of `.output/public` below `baseURL`; a path that leaves the folder gets `undefined`. */
export function servePublic(publicDir: string, baseURL: string): Serve {
  return async (path) => {
    if (!path.startsWith(baseURL)) return undefined
    let segments: string[]
    try {
      segments = path.slice(baseURL.length).split("/").map(decodeURIComponent)
    } catch {
      return undefined
    }
    if (segments.some((segment) => segment === "" || segment === "." || segment === ".." || /[\\/\0]/.test(segment)))
      return undefined
    const file = Bun.file(join(publicDir, ...segments))
    return (await file.exists()) ? new Response(file) : undefined
  }
}

/**
 * The build path: each image the written pages name in `x-hamur-og-image` is drawn once, for the first page that asked, by
 * `prerender:done` (with its fonts inlined) in tabs of one Chrome, looked for at the first image, and closed after the last, also on an error.
 */
export function prerenderImages(hamur: HamurContext, options: WebViewOptions = {}, fonts?: FontSource): void {
  const images = new Map<string, { page: string; image: PrerenderImage }>()
  hamur.hooks.hook("prerender:page", (page) => {
    const value = page.headers.get(OG_HEADER)
    if (value === null) return
    const image = decodePrerenderImage(value)
    if (!image) throw new Error(`og-image: ${page.path}: the ${OG_HEADER} header is not an image job`)
    if (!images.has(image.file)) images.set(image.file, { page: page.path, image })
  })
  hamur.hooks.hook("prerender:done", async (_pages, run) => {
    const jobs = [...images.values()]
    images.clear()
    if (run.checkOnly || jobs.length === 0) return
    const { baseURL } = hamur.options.app
    const serve = servePublic(join(hamur.options.outputDir, "public"), baseURL)
    const pool = createWebViewPool(options)
    try {
      const rendered = await Promise.all(
        jobs.map(async ({ page, image }) =>
          pool.render(
            {
              html: fonts ? await fonts.apply(image.html) : image.html,
              width: image.width,
              height: image.height,
              baseURL,
              page,
              template: image.template,
            },
            serve,
          ),
        ),
      )
      jobs.forEach(({ image }, index) => emitPublicAsset(`/${IMAGE_PREFIX}${image.file}`, rendered[index]!))
    } finally {
      pool.close()
    }
  })
}
