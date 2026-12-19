import type { PageEntry } from "@hamur/content"
import { queryCollection } from "@hamur/content/query"
import type { Load } from "hamur/app"
import { listPosts } from "../../shared/posts.ts"

export const load = (async () => {
  const [page, posts] = await Promise.all([queryCollection<PageEntry>("pages").path("/").first(), listPosts()])
  return { page: page ?? null, posts }
}) satisfies Load
