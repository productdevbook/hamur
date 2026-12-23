import { param, read, useData } from "@hamur/adapter-html"
import { $graphql, createError, type ReadContext } from "hamur/app"
import { PostPage } from "#hamur/graphql-operations"

async function loadPost({ id }: { id: string }, { signal }: ReadContext) {
  const { data, errors } = await $graphql(PostPage, { id }, { signal })
  if (errors) throw createError({ status: 502, message: errors[0]!.message })
  if (!data?.post) throw createError({ status: 404, message: "Post not found" })
  return data.post
}

export const reads = { post: read(loadPost, { id: param("id") }) }

const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

export default function Post(): string {
  const { post } = useData(reads)
  return `<h1>${escape(post.title)}</h1><p>${escape(post.author.name)}</p>`
}
