import type { Load } from "hamur/app"
import { listPosts } from "#server"

export const searchKeys = ["page"]
export const serialization = "auto"

export const load = (async ({ depends, search }) => {
  depends("posts:list")
  return { page: Number(search.page ?? 1), posts: await listPosts() }
}) satisfies Load
