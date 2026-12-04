declare module "#hamur/graphql-operations" {
  import type { TypedDocument } from "hamur/app"
  export const PostPage: TypedDocument<
    { post: { title: string; author: { name: string }; publishedAt: string | null } | null },
    { id: string }
  >
  export const RenamePost: TypedDocument<{ renamePost: { id: string; title: string } }, { id: string; title: string }>
  export const PostAdded: TypedDocument<{ postAdded: { id: string; title: string } }, { authorId?: string | null }>
}
