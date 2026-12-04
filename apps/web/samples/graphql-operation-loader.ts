import { $graphql, createError, type Load } from "hamur/app"
import { PostPage } from "#hamur/graphql-operations"

export const load = (async ({ params }) => {
  const { data, errors } = await $graphql(PostPage, { id: params.id! })
  if (errors) throw createError({ status: 502, message: errors[0]!.message })
  if (!data?.post) throw createError({ status: 404, message: "Post not found" })
  return data.post
}) satisfies Load
