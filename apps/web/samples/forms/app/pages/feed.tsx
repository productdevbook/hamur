import { read, useData, useRouter } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import { listPosts } from "#server"

export const meta = { staleTime: 30_000 } satisfies PageMeta
export const reads = { posts: read(listPosts) }

export default function Feed() {
  const { posts } = useData(reads)
  const router = useRouter()
  return (
    <main>
      <h1>Posts</h1>
      <ul>
        {posts.map((post) => (
          <li key={post.id}>{post.title}</li>
        ))}
      </ul>
      <button type="button" onClick={() => router.refresh(listPosts)}>
        Reload
      </button>
    </main>
  )
}
