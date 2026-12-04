import { useHead } from "@hamur/adapter-react"

export default function Product() {
  useHead({
    jsonLd: { "@type": "Product", name: "Anvil", description: "A very heavy anvil." },
  })
  return <h1>Anvil</h1>
}
