import { useScript } from "@hamur/scripts/react"

export default function Page() {
  useScript({ src: "https://cdn.example.com/widget.js", crossorigin: false })
  useScript({
    src: "https://cdn.example.com/lib.js",
    integrity: "sha384-oqVuAfXRKap7fdgcCY5uykM6+R9GqQ8K/uxy9rx7HNQlGYl1kPzQho1wx4JwY8wC",
  })
  return null
}
