import { $graphql, createError, type Load } from "hamur/app"
import { Books } from "#hamur/graphql-operations"

export const load = (async () => {
  const { data, errors } = await $graphql(Books, { first: 20 })
  if (errors) throw createError({ status: 502, message: errors[0]!.message })
  return data?.books ?? []
}) satisfies Load
