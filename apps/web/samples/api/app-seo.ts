import { seoMetaToHead } from "hamur/adapter"
import type { SeoMetaInput } from "hamur/app"

const input: SeoMetaInput = {
  title: "Pricing",
  description: "Plans and prices",
  ogImage: "/og.png",
  twitterCard: "summary_large_image",
}

export const head = seoMetaToHead(input)
