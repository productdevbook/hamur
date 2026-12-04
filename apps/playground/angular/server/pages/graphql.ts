import { defineHandler } from "hamur/server"
import { $graphql, createError } from "hamur/app"
import { Notes } from "#hamur/graphql-operations"

export const loadGraphql = defineHandler({
  method: "GET",
  async handler() {
    const { data, errors } = await $graphql(Notes)
    if (errors) throw createError({ status: 502, message: errors[0]!.message })
    return data!.notes
  },
})
