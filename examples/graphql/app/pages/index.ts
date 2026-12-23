import { useData, useHead, read } from "@hamur/adapter-html"
import { $graphql, createError } from "hamur/app"
import { Posts } from "#hamur/graphql-operations"
import { escapeHtml } from "../utils/escape.ts"

async function listPosts() {
  const { data, errors } = await $graphql(Posts, { first: 10 })
  if (errors) throw createError({ status: 502, message: errors[0]!.message })
  return data!.posts
}

export const reads = { posts: read(listPosts) }

export default function Home(): string {
  const { posts } = useData(reads)
  useHead({ title: "Posts" })
  return `<main>
  <h1>graphql</h1>
  <ul>
    ${posts.map((post) => `<li>${escapeHtml(post.title)} by ${escapeHtml(post.author.name)}</li>`).join("\n    ")}
  </ul>
</main>`
}
