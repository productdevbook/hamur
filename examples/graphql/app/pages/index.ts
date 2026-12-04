import { useData, useHead } from "@hamur/adapter-html"
import { escapeHtml } from "../utils/escape.ts"
import type { Route } from "./+types/index"

export default function Home(): string {
  const posts = useData<Route.Name>()
  useHead({ title: "Posts" })
  return `<main>
  <h1>graphql</h1>
  <ul>
    ${posts.map((post) => `<li>${escapeHtml(post.title)} by ${escapeHtml(post.author.name)}</li>`).join("\n    ")}
  </ul>
</main>`
}
