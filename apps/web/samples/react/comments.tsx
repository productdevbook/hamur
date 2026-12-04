import { useAsyncData, useFetch } from "@hamur/adapter-react"

interface Comment {
  id: number
  text: string
}

export default function Comments({ postId }: { postId: string }) {
  const { data, status, refresh } = useFetch<Comment[]>(`/api/posts/${postId}/comments`, { default: () => [] })
  const count = useAsyncData("comment-count", async () => (data ?? []).length, { server: false })
  return (
    <section>
      <p>{status === "pending" ? "Loading" : `${count.data ?? 0} comments`}</p>
      <ul>
        {data?.map((comment) => (
          <li key={comment.id}>{comment.text}</li>
        ))}
      </ul>
      <button type="button" onClick={() => void refresh()}>
        Reload
      </button>
    </section>
  )
}
