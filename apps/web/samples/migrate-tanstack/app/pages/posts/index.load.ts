import type { Load } from "hamur/app"
import { listPosts } from "../../../server/index.ts"

export const searchKeys = ["page"]

export const load = (async ({ search }) => ({
  page: Number(search.page ?? 1),
  posts: await listPosts(),
})) satisfies Load
