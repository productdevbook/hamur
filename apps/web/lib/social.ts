import { useRuntimeConfig, useSeoMeta, useSiteConfig } from "@hamur/adapter-html"
import { defineOgImage } from "@hamur/og-image/html"
import { SOCIAL } from "./brand.ts"
import type { ObjectName } from "./objects.ts"

/** What the picture of a page shows besides its title. */
export interface Card {
  path: string
  drawing: ObjectName
}

const SHARED_ALT = "Hamur, a full-stack web framework for Bun: write a file, get a page."

/** The picture of the home page, and of every page without one of its own. */
function sharedPicture() {
  const url = `${useSiteConfig().url}${useRuntimeConfig().app.baseURL}opengraph-image.png`
  return {
    ogImage: { url, type: "image/png" as const, width: 2400, height: 1260, alt: SHARED_ALT },
    twitterImage: { url, alt: SHARED_ALT },
  }
}

/** The Open Graph and Twitter tags of a page; the canonical link and `og:url` come from `site`. */
export function useSocial(title: string | undefined, description: string | undefined, card?: Card): void {
  const own = title !== undefined && card !== undefined
  if (own) defineOgImage({ template: "Page", props: { title, ...card }, alt: `${title}, on Hamur` })
  useSeoMeta({
    ...(title === undefined ? {} : { ogTitle: title }),
    ...(description === undefined ? {} : { ogDescription: description }),
    ...(own ? {} : sharedPicture()),
    twitterCard: "summary_large_image",
    twitterSite: SOCIAL.x.label,
  })
}
