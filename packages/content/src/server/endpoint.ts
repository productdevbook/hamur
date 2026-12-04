/// <reference path="../env.d.ts" />
import store from "#hamur/content/store"
import { createError, defineHandler } from "hamur/server"
import { answerQuery, QueryError } from "../runtime/query.ts"

export const contentQuery = defineHandler({
  route: "/_hamur/content/query",
  method: "POST",
  async handler(input: unknown) {
    try {
      return await answerQuery(store, input)
    } catch (error) {
      if (error instanceof QueryError) throw createError({ status: 400, message: error.message })
      throw error
    }
  },
})
