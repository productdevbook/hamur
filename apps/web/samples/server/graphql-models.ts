export interface PostRow {
  id: string
  title: string
  authorId: string
  publishedAt: Date | null
}

declare module "hamur/server" {
  interface GraphQLModels {
    Post: PostRow
  }
  interface GraphQLScalars {
    DateTime: { internal: Date; external: string }
  }
}
