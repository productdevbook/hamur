import type { GraphQLModel, GraphQLScalar, GraphQLScalarExternal, GraphQLScalarInternal } from "hamur/server";
declare module "hamur/server" {
  interface GraphQLSchemaTypes {
    Node: GraphQLSchemaTypes["Post"] | GraphQLSchemaTypes["User"];
    Post: { __typename?: "Post"; id: string; title: string; author: GraphQLSchemaTypes["User"]; tags: Iterable<string>; status: "DRAFT" | "PUBLISHED"; publishedAt: GraphQLScalarInternal<"DateTime"> | null };
    User: { __typename?: "User"; id: string; name: string };
    SearchResult: GraphQLSchemaTypes["Post"] | GraphQLSchemaTypes["User"];
    RenamePostInput: { id: string; title: string; note?: string | null };
    PostRef: { id: string; slug?: never } | { slug: string; id?: never };
  }
  interface GraphQLFields {
    Node: { __resolveType: { parent: GraphQLModel<"Node">; result: "Post" | "User" } };
    Post: {
      id: { parent: GraphQLModel<"Post">; args: {}; result: string };
      title: { parent: GraphQLModel<"Post">; args: {}; result: string };
      author: { parent: GraphQLModel<"Post">; args: {}; result: GraphQLModel<"User"> };
      tags: { parent: GraphQLModel<"Post">; args: {}; result: Iterable<string> };
      status: { parent: GraphQLModel<"Post">; args: {}; result: "DRAFT" | "PUBLISHED" };
      publishedAt: { parent: GraphQLModel<"Post">; args: {}; result: GraphQLScalarInternal<"DateTime"> | null };
    };
    User: {
      id: { parent: GraphQLModel<"User">; args: {}; result: string };
      name: { parent: GraphQLModel<"User">; args: {}; result: string };
    };
    SearchResult: { __resolveType: { parent: GraphQLModel<"SearchResult">; result: "Post" | "User" } };
    DateTime: GraphQLScalar<GraphQLScalarInternal<"DateTime">, GraphQLScalarExternal<"DateTime">>;
    Query: {
      post: { parent: {}; args: { ref: GraphQLSchemaTypes["PostRef"] }; result: GraphQLModel<"Post"> | null };
      posts: { parent: {}; args: { first: number | null; status?: "DRAFT" | "PUBLISHED" | null }; result: Iterable<GraphQLModel<"Post">> };
      search: { parent: {}; args: { text: string }; result: Iterable<GraphQLModel<"SearchResult">> };
      node: { parent: {}; args: { id: string }; result: GraphQLModel<"Node"> | null };
    };
    Mutation: {
      renamePost: { parent: {}; args: { input: GraphQLSchemaTypes["RenamePostInput"] }; result: GraphQLModel<"Post"> };
    };
    Subscription: {
      postRenamed: { parent: {}; args: { id: string }; result: GraphQLModel<"Post">; subscription: true };
      count: { parent: {}; args: {}; result: number; subscription: true };
    };
  }
  interface GraphQLContext extends Awaited<ReturnType<typeof import("../../server/graphql/context")["default"]>> {}
}
