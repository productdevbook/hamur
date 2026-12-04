import { useData, useHead } from "@hamur/adapter-html"
import { escapeHtml } from "../utils/escape.ts"

export default function Home(): string {
  const posts = useData<{ id: string; title: string; author: { name: string } }[]>()
  useHead({ title: "Posts" })
  return `<main>
  <h1>graphql</h1>
  <ul>
    ${posts.map((post) => `<li>${escapeHtml(post.title)} by ${escapeHtml(post.author.name)}</li>`).join("\n    ")}
  </ul>
</main>`
}
