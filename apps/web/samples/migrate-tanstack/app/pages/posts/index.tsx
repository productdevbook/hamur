import { Link, useData, useSearch } from "@hamur/adapter-react"
import { schema } from "../../utils/standard-schema.ts"

export const search = schema<{ page: number }>(
  { type: "object", properties: { page: { type: "integer" } } },
  (value) => {
    const page = Number((value as { page?: unknown } | undefined)?.page ?? 1)
    return Number.isInteger(page) && page >= 1
      ? { value: { page } }
      : { issues: [{ message: "page must be a whole number from 1", path: ["page"] }] }
  },
)

export default function Posts() {
  const { posts } = useData<{ page: number; posts: { id: string; title: string }[] }>()
  const page = useSearch((current) => Number(current.page))
  return (
    <section>
      <ul>
        {posts.map((post) => (
          <li key={post.id}>
            <Link to={`/posts/${post.id}`}>{post.title}</Link>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => page.set((prev) => ({ ...prev, page: Number(prev.page) + 1 }))}>
        Page {page.value + 1}
      </button>
    </section>
  )
}
