import { useData, useRouter } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"

export const meta = { staleTime: 30_000 } satisfies PageMeta

export default function Feed() {
  const { page, posts } = useData<{ page: number; posts: Array<{ id: string; title: string }> }>()
  const router = useRouter()
  return (
    <main>
      <h1>Page {page}</h1>
      <ul>
        {posts.map((post) => (
          <li key={post.id}>{post.title}</li>
        ))}
      </ul>
      <button type="button" onClick={() => router.refresh("posts:list")}>
        Reload
      </button>
    </main>
  )
}
