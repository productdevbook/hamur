declare module "#server" {
  import type { CmsCommentList } from "@hamur/cms/server"
  import type { Handler } from "hamur/server"

  export const postComments: Handler<{ slug: string[]; cursor?: string }, CmsCommentList>
}
