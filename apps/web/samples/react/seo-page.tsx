import { useSeoMeta } from "@hamur/adapter-react"

export default function Article() {
  useSeoMeta({
    title: "Choosing an anvil",
    description: "How weight and shape affect your choice.",
    ogType: "article",
    articlePublishedTime: "2026-03-01T10:00:00Z",
    articleModifiedTime: "2026-03-02T09:00:00Z",
    articleAuthor: ["https://example.com/ada", "https://example.com/lee"],
    articleSection: "Tools",
    articleTag: ["forging", "workshop"],
    ogImage: "https://example.com/anvil.png",
    twitterCard: "summary_large_image",
  })
  return <h1>Choosing an anvil</h1>
}
