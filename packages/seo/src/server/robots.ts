/// <reference path="../env.d.ts" />
import { body, sitemap } from "#hamur/seo/robots"
import { defineHandler, useSiteConfig } from "hamur/server"
import { NOINDEX_BODY } from "../robots/body.ts"

export const robotsTxt = defineHandler({
  route: "/robots.txt",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    const site = useSiteConfig(event)
    const text = !site.indexable
      ? NOINDEX_BODY
      : site.url !== undefined && sitemap !== null
        ? `${body}\nSitemap: ${site.url}${sitemap}\n`
        : body
    return new Response(text, { headers: { "content-type": "text/plain; charset=utf-8" } })
  },
})
