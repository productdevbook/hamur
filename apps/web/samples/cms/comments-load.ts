import type { CmsCommentList } from "@hamur/cms/server"
import type { Load } from "hamur/app"

export const load = (async ({ route, query, fetch }) => ({
  comments: await fetch<CmsCommentList>("/api/post-comments", {
    query: { path: route.path, cursor: query.comments },
  }),
})) satisfies Load
