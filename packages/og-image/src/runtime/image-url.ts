import type { OgImageRuntime } from "../build/templates.ts"
import { encodeParams, IMAGE_PREFIX, imageFile, imageVersion, pageOf, signedText, type ImageExt } from "../url.ts"
import type { ResolvedCall } from "./input.ts"

export interface ImageUrlOptions {
  config: OgImageRuntime
  dev: boolean
  prerender: boolean
  sign(text: string): Promise<string>
  warn(message: string): void
}

export interface RouteRef {
  name: string
  path: string
}

/**
 * The path and query of a render's image URL, or none with the reason logged once per route name, which a build bounds
 * (a dynamic route has one name for every slug).
 */
export function createImageUrl({ config, dev, prerender, sign, warn }: ImageUrlOptions) {
  const logged = new Set<string>()
  const warnOnce = (key: string, message: string) => {
    if (logged.has(key)) return
    logged.add(key)
    warn(message)
  }
  /** `file`, the path below `_hamur/og/`, is set in the prerender form, whose image the build writes. */
  const imageUrl = async (
    call: ResolvedCall,
    route: RouteRef,
  ): Promise<{ url: string; ext: ImageExt; file?: string } | undefined> => {
    const file = config.files[route.name]
    if (file !== undefined) {
      if (dev)
        warnOnce(`file ${route.name}`, `[og-image] ${route.path} has ${file}; defineOgImage writes no og:image there`)
      return undefined
    }
    const page = pageOf(route.path)
    const v = imageVersion({
      page,
      template: call.template,
      version: config.versions[call.template]!,
      props: call.props,
      width: call.width,
      height: call.height,
    })
    const p = () => encodeParams([call.template, call.props, call.width, call.height])
    const path = (ext: ImageExt) => `${config.baseURL}${IMAGE_PREFIX}${imageFile(page, v, ext)}`
    if (prerender && config.prerender) return { url: path("png"), ext: "png", file: imageFile(page, v, "png") }
    if (dev) return { url: `${path("png")}?p=${p()}`, ext: "png" }
    if (!config.runtime) {
      warnOnce(
        `off ${route.name}`,
        `[og-image] ${route.path} calls defineOgImage but is not prerendered and ogImage.runtime is off; no og:image is written`,
      )
      return undefined
    }
    const ext = config.runtimeExt
    const params = p()
    return { url: `${path(ext)}?p=${params}&s=${await sign(signedText(page, v, ext, params))}`, ext }
  }
  return { imageUrl, warnOnce }
}
