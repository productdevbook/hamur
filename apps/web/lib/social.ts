import { useSeoMeta } from "@hamur/adapter-html"

/** The Open Graph and Twitter tags of a page; the canonical link and `og:url` come from `site`. */
export function useSocial(title: string | undefined, description: string | undefined): void {
  useSeoMeta({
    ...(title === undefined ? {} : { ogTitle: title }),
    ...(description === undefined ? {} : { ogDescription: description }),
    twitterCard: "summary_large_image",
  })
}
