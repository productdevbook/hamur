import { createError, defineHandler } from "hamur/server"
import { isRefreshRefusal, parseRefreshBody } from "../runtime/refresh-body.ts"
import { refreshContent } from "./live.ts"

/** `hamur dev` only; the dev runner has re-run the build loaders of the collections before this drops the live results. */
export const contentRefresh = defineHandler({
  route: "/_hamur/content/refresh",
  method: "POST",
  raw: true,
  async handler(_, { event }) {
    try {
      await refreshContent(parseRefreshBody(await event.request.text()))
    } catch (error) {
      if (isRefreshRefusal(error)) throw createError({ status: 400, message: (error as Error).message })
      throw error
    }
    return new Response(null, { status: 204 })
  },
})
