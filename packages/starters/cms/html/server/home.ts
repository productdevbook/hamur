import type { PageEntry } from "@hamur/content"
import { queryCollection } from "@hamur/content/query"
import { defineHandler } from "hamur/server"
import { listPosts } from "../shared/posts.ts"

export const getHome = defineHandler({
  method: "GET",
  async handler() {
    const [page, posts] = await Promise.all([queryCollection<PageEntry>("pages").path("/").first(), listPosts()])
    return { page: page ?? null, posts }
  },
})
