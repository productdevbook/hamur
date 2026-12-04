import { expect, test } from "bun:test"
import { parse } from "../server/graphql/parser.ts"
import { buildSchema } from "../server/graphql/schema.ts"
import { mergeModuleSchemas } from "./graphql.ts"

const source = (file: string, text: string) => ({ file, document: parse(text) })

const typesOf = (app: Array<ReturnType<typeof source>>, modules: Array<ReturnType<typeof source>>) => {
  const { sources, errors } = mergeModuleSchemas(app, modules)
  expect(errors).toEqual([])
  const built = buildSchema(sources)
  expect(built.errors).toEqual([])
  return built.compact!.types.map((type) => ("f" in type ? `${type.n}(${type.f.map(({ n }) => n).join(",")})` : type.n))
}

test("a module's Query extends the app's, and its own types join the schema", () => {
  const app = [source("server/graphql/posts.graphql", "type Post { id: ID! }\ntype Query { posts: [Post!]! }\n")]
  const mod = [
    source(
      ".hamur/content/content.graphql",
      '"Blog entries."\ntype Blog { title: String }\ntype Query { blog: [Blog!]! }\n',
    ),
  ]
  expect(typesOf(app, mod)).toEqual(["Post(id)", "Query(posts,blog)", "Blog(title)"])
})

test("a module's Query is the root when the app has no server/graphql, and a second module's extends it", () => {
  const first = source(".hamur/a.graphql", "type Query { a: Int }\n")
  const second = source(".hamur/b.graphql", "type Query { b: Int }\n")
  expect(typesOf([], [first, second])).toEqual(["Query(a,b)"])
})

test("the root a schema definition names is the one a module's Query extends", () => {
  const app = [source("server/graphql/root.graphql", "schema { query: Root }\ntype Root { a: Int }\n")]
  const mod = [source(".hamur/m.graphql", "type Root { b: Int }\n")]
  expect(typesOf(app, mod)).toEqual(["Root(a,b)"])
})

test("a type or a root field that an earlier source has fails, naming both files", () => {
  const app = [source("server/graphql/posts.graphql", "type Blog { id: ID! }\ntype Query { blog: Blog }\n")]
  const mod = [
    source(
      ".hamur/content/content.graphql",
      "type Blog { title: String }\ntype Query { blog: [Blog!]! }\nextend type Query { blogItem(path: String!): Blog }\n",
    ),
  ]
  expect(mergeModuleSchemas(app, mod).errors).toEqual([
    '.hamur/content/content.graphql: type "Blog" is also defined in server/graphql/posts.graphql',
    '.hamur/content/content.graphql: field "Query.blog" is also defined in server/graphql/posts.graphql',
  ])
  const other = [source(".hamur/other.graphql", "type Query { blogItem: Int }\n")]
  expect(
    mergeModuleSchemas([], [source(".hamur/content/content.graphql", "type Query { blogItem: Int }\n"), ...other])
      .errors,
  ).toEqual(['.hamur/other.graphql: field "Query.blogItem" is also defined in .hamur/content/content.graphql'])
})
