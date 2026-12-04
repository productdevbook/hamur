import type { GraphQLResponse } from "hamur/app"
import { PostAdded } from "#hamur/graphql-operations"

type PostAddedData = { postAdded: { id: string; title: string } }

export function watchPosts(authorId: string, onPost: (post: PostAddedData["postAdded"]) => void): () => void {
  const params = new URLSearchParams({ documentId: PostAdded.documentId, variables: JSON.stringify({ authorId }) })
  const source = new EventSource(`/api/graphql?${params}`)
  source.addEventListener("next", (event) => {
    const { data, errors }: GraphQLResponse<PostAddedData> = JSON.parse(event.data)
    if (errors) console.error(errors[0]!.message)
    else onPost(data!.postAdded)
  })
  source.addEventListener("complete", () => source.close())
  return () => source.close()
}
