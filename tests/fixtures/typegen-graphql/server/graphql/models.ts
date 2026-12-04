export interface PostRow {
  id: string
  title: string
  authorId: string
  tags: string[]
  status: "DRAFT" | "PUBLISHED"
  publishedAt: Date | null
}

export const rows: PostRow[] = [
  { id: "1", title: "Hello", authorId: "u1", tags: ["intro"], status: "PUBLISHED", publishedAt: new Date(0) },
]

declare module "hamur/server" {
  interface GraphQLModels {
    Post: PostRow
  }
  interface GraphQLScalars {
    DateTime: { internal: Date; external: string }
  }
}
