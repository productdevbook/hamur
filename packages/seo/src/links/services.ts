import type { HamurContext } from "hamur/kit"

/** Paths a host answers itself, in front of the app: `/_vercel/image`, `/.netlify/images`, `/cdn-cgi/image`, `/_amplify/image`. */
const PLATFORM = /^\/(?:_vercel|\.netlify|cdn-cgi|_amplify)\//
const SOURCE_IN_QUERY = new Set(["/_vercel/image", "/.netlify/images", "/_amplify/image"])
const SOURCE_IN_PATH = /^\/cdn-cgi\/image\/[^/]+\/(.+)$/
const READABLE_SOURCE = /^(?:\/|https?:\/\/)/i

/** Services whose address on the app's own origin is the path of the app's own file. */
const READS_APP_FILES = new Set(["fastly", "edgeonePages", "netlifyLargeMedia"])
/** Services that keep their own files and answer on the app's own origin unless `options.origin` names another. */
const ON_APP_ORIGIN = new Set(["glide", "umbraco", "strapi", "strapi5"])
const PROVIDER_FILE = /^\.{0,2}\/|\.[cm]?[jt]s$/

interface ImageConfig {
  provider?: string
  providers?: Record<string, { provider?: string; options?: { origin?: unknown } }>
  presets?: Record<string, { provider?: string }>
}

export interface ImageServices {
  /** Path prefixes of the site an image service answers. */
  below: string[]
  /** A service answers at the root of the site, so no image path tells whether it is the service's. */
  anywhere: boolean
}

/** An address the host answers, with the image it transforms where the address holds one. */
export function platformAddress(url: URL): { source?: string } | undefined {
  if (!PLATFORM.test(url.pathname)) return undefined
  if (SOURCE_IN_QUERY.has(url.pathname)) {
    const source = url.searchParams.get("url")
    return source !== null && READABLE_SOURCE.test(source) ? { source } : {}
  }
  const path = SOURCE_IN_PATH.exec(url.pathname)?.[1]
  if (path === undefined) return {}
  return { source: `${/^https?:\/\//i.test(path) ? path : `/${path.replace(/^\/+/, "")}`}${url.search}` }
}

/** Where the providers of `@hamur/image`'s options answer on the site's own origin; `onSite` tells whether an origin is the site's. */
export function imageServices(hamur: HamurContext, onSite: (url: URL) => boolean, base: string): ImageServices {
  const image = hamur.options.modules.find(
    (use) => (use["~use"] as { meta?: { name?: string } }).meta?.name === "image",
  )?.options as ImageConfig | undefined
  const services: ImageServices = { below: [], anywhere: false }
  if (image === undefined) return services
  const configured = image.providers ?? {}
  const names = new Set([
    ...Object.keys(configured),
    ...[image, ...Object.values(image.presets ?? {})].flatMap(({ provider }) =>
      provider === undefined ? [] : [provider],
    ),
  ])
  for (const name of names) {
    const entry = configured[name]
    const provider = entry?.provider ?? name
    const origin = entry?.options?.origin
    let path = ""
    if (typeof origin === "string" && origin !== "") {
      let url: URL
      try {
        url = new URL(origin, base)
      } catch {
        continue
      }
      if (!onSite(url)) continue
      path = url.pathname.replace(/\/+$/, "")
    } else if (!ON_APP_ORIGIN.has(provider) && !PROVIDER_FILE.test(provider)) continue
    if (path !== "") services.below.push(`${path}/`)
    else if (!READS_APP_FILES.has(provider)) services.anywhere = true
  }
  return services
}
