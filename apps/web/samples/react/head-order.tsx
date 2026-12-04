import { useHead } from "@hamur/adapter-react"

export default function Post() {
  useHead({
    title: "Anvil",
    templateParams: { separator: "·", site: { name: "Forge" } },
    titleTemplate: "%s %separator %site.name",
    link: [{ rel: "preload", href: "/hero.avif", as: "image", tagPriority: "high" }],
    script: [{ src: "/chat.js", async: "", tagPosition: "bodyClose", tagPriority: "low" }],
    noscript: [{ innerHTML: '<img src="/pixel.gif" alt="">', tagPosition: "bodyOpen" }],
    jsonLd: { "@type": "Product", name: "Anvil" },
  })
  return <h1>Anvil</h1>
}
