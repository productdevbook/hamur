/// <reference path="../env.d.ts" />
import store from "#hamur/content/store"
import { createError, defineHandler } from "hamur/server"
import { accessFor } from "./access.ts"
import { answerQuery, QueryError } from "../runtime/query.ts"

export const contentQuery = defineHandler({
  route: "/_hamur/content/query",
  method: "POST",
  async handler(input: unknown, { event }) {
    try {
      return await answerQuery(store, input, accessFor(event), event)
    } catch (error) {
      if (error instanceof QueryError) throw createError({ status: 400, message: error.message })
      throw error
    }
  },
})
