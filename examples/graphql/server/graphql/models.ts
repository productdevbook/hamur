export interface PostRow {
  id: string
  title: string
  authorId: string
}

declare module "hamur/server" {
  interface GraphQLModels {
    Post: PostRow
  }
}
