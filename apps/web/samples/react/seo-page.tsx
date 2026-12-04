import { useSeoMeta } from "@hamur/adapter-react"

export default function Product() {
  useSeoMeta({
    title: "Anvil",
    description: "A very heavy anvil.",
    ogImage: "https://example.com/anvil.png",
    twitterCard: "summary_large_image",
  })
  return <h1>Anvil</h1>
}
