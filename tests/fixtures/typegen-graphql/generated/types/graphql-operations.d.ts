declare module "#hamur/graphql-operations" {
  import type { TypedDocument } from "hamur/app";
  import type { GraphQLScalarExternal } from "hamur/server";
  export const PostPage: TypedDocument<{ post: { title: string; publishedAt: GraphQLScalarExternal<"DateTime"> | null; tags?: Array<string>; author: { name: string } } | null }, { ref: Inputs["PostRef"]; withTags?: boolean | null }>;
  export const Search: TypedDocument<{ search: Array<{ __typename: "Post"; id: string; title: string } | { __typename: "User"; id: string; name: string }>; first: Array<{ id: string; status: "DRAFT" | "PUBLISHED" }> }, { text: string }>;
  export const RenamePost: TypedDocument<{ renamePost: { id: string; title: string } }, { input: Inputs["RenamePostInput"] }>;
  export const PostRenamed: TypedDocument<{ postRenamed: { id: string; title: string } }, { id: string }>;
  export const EmptyPost: TypedDocument<{ post: Record<never, never> | null }, { ref: Inputs["PostRef"] }>;
  interface Inputs {
    PostRef: { id: string; slug?: never } | { slug: string; id?: never };
    RenamePostInput: { id: string; title: string; note?: string | null };
  }
}
