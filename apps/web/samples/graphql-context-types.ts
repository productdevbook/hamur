export {}

declare module "hamur/server" {
  interface GraphQLContext {
    viewer: string | null
  }
}
