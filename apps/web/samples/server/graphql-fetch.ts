import { $fetch } from "hamur/server"

interface GraphQLResult<Data> {
  data?: Data
  errors?: Array<{ message: string; path?: Array<string | number>; extensions?: Record<string, unknown> }>
}

const POSTS = `query Posts($first: Int) {
  posts(first: $first) { id title author { name } }
}`

export async function loadPosts(first: number) {
  const result = await $fetch<GraphQLResult<{ posts: Array<{ id: string; title: string; author: { name: string } }> }>>(
    "/api/graphql",
    {
      method: "POST",
      body: { query: POSTS, operationName: "Posts", variables: { first } },
    },
  )
  if (result.errors) throw new Error(result.errors[0]!.message)
  return result.data!.posts
}

export function getPost(id: string) {
  return $fetch<GraphQLResult<{ post: { title: string } | null }>>("/api/graphql", {
    query: { query: "query Post($id: ID!) { post(id: $id) { title } }", variables: JSON.stringify({ id }) },
  })
}
