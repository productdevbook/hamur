import { $graphql } from "hamur/app"
import { RenamePost } from "#hamur/graphql-operations"

export async function rename(id: string, title: string) {
  const { data, errors } = await $graphql(RenamePost, { id, title }, { headers: { authorization: "Bearer token" } })
  if (errors) return { error: errors[0]!.message }
  return { post: data!.renamePost }
}
