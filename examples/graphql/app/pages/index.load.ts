import { $graphql, createError, type Load } from "hamur/app"
import { Posts } from "#hamur/graphql-operations"

export const load = (async () => {
  const { data, errors } = await $graphql(Posts, { first: 10 })
  if (errors) throw createError({ status: 502, message: errors[0]!.message })
  return data!.posts
}) satisfies Load
