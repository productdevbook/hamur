import { useHead } from "@hamur/adapter-react"

export default function Contact() {
  useHead({
    title: "Contact",
    htmlAttrs: { lang: "en" },
    meta: [{ name: "robots", content: "noindex" }],
    link: [{ rel: "canonical", href: "https://example.com/contact" }],
  })
  return <h1>Contact</h1>
}
