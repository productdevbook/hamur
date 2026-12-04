/// <reference path="../env.d.ts" />
import config from "#hamur/og-image/config"
import { env } from "#hamur/env/source"
import { seoMetaToHead, type ResolvedRoute } from "hamur/adapter"
import { definePlugin, siteConfigOf, type AppContext, type SeoMetaInput } from "hamur/app"
import { useLogger, type HamurEvent } from "hamur/server"
import { isPrerender } from "hamur/server/internal"
import { SERVED_ORIGIN } from "../document.ts"
import { encodePrerenderImage, OG_HEADER } from "../raster/job.ts"
import { loadTemplate, templateSite } from "../server/render.ts"
import { runTemplate } from "../server/route.ts"
import { ogSecret, signature } from "../server/sign.ts"
import { pageOf, type ImageExt } from "../url.ts"
import { bindServerSide, OG_STATE, type OgImageState } from "./call.ts"
import { createImageUrl } from "./image-url.ts"
import { resolveCall, type ResolvedCall } from "./input.ts"

const MAX_CRAWLED_URL = 2048
const dev = import.meta.dev === true
const { imageUrl, warnOnce } = createImageUrl({
  config,
  dev,
  prerender: import.meta.prerender === true,
  sign: async (text) => signature(text, ogSecret(env)),
  warn: (message) => useLogger().warn(message),
})

function seoOf(url: string, ext: ImageExt, call: ResolvedCall): SeoMetaInput {
  const alt = call.alt === undefined ? {} : { alt: call.alt }
  return {
    ogImage: {
      url,
      width: call.width,
      height: call.height,
      type: ext === "svg" ? "image/svg+xml" : "image/png",
      ...alt,
    },
    twitterImage: { url, ...alt },
    twitterCard: "summary_large_image",
  }
}

function checkLength(app: AppContext, route: ResolvedRoute, url: string): void {
  const origin = siteConfigOf(app).url ?? (app.event ? new URL(app.event.request.url).origin : "")
  const length = origin.length + url.length
  if (length > MAX_CRAWLED_URL)
    warnOnce(
      `length ${route.name}`,
      `[og-image] ${route.path}: the image URL is ${length} characters; some crawlers drop URLs over ${MAX_CRAWLED_URL}`,
    )
}

/** The template's HTML for the build, in the answer header of a prerender request only, so no client sees it. */
async function handPrerenderImage(
  event: HamurEvent,
  call: ResolvedCall,
  route: ResolvedRoute,
  file: string,
): Promise<void> {
  const template = await loadTemplate(call.template, { page: pageOf(route.path), origin: SERVED_ORIGIN })
  if (!template) return
  const html = await runTemplate(template, call.props, templateSite(event), route.path, call.template)
  event.response.headers.set(
    OG_HEADER,
    encodePrerenderImage({ file, html, width: call.width, height: call.height, template: call.template }),
  )
}

/** The server side of `defineOgImage`; the last call of the render writes its tags once the page finished, when the URL is signed. */
export default definePlugin((app) => {
  if (!app.event) return
  let call: ResolvedCall | undefined
  bindServerSide(app, {
    record(input) {
      call = resolveCall(input, config)
    },
  })
  app.hooks.hook("page:finish", async (route) => {
    if (!call) return
    const image = await imageUrl(call, route)
    if (!image) return
    if (image.file !== undefined && app.event && isPrerender(app.event.request))
      await handPrerenderImage(app.event, call, route, image.file)
    if (dev) checkLength(app, route, image.url)
    const seo = seoOf(image.url, image.ext, call)
    app.head.push(seoMetaToHead(seo))
    app.state.set(OG_STATE, { path: route.path, seo } satisfies OgImageState)
  })
})
