import { defineHandler, revalidateTag } from "hamur/server"
import { state } from "./state.ts"

export const urlEntries = defineHandler({
  route: "/_sitemap/urls",
  method: "GET",
  handler: () => [{ loc: "/from-url" }],
})

export const publish = defineHandler({
  route: "/_posts/publish",
  method: "POST",
  async handler() {
    state.version++
    await revalidateTag("posts")
    return { version: state.version }
  },
})

export const runs = defineHandler({
  route: "/_posts/runs",
  method: "GET",
  handler: () => state.runs.splice(0),
})
