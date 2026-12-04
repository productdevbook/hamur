import { useAsyncData, useRoute } from "@hamur/adapter-react"
import { getPost } from "#server"

export default function Post() {
  const { id } = useRoute().params
  const { data, error, status } = useAsyncData(getPost, () => ({ id: id as string }))
  if (error) return <p role="alert">{error.message}</p>
  if (!data) return <p>{status === "pending" ? "Loading" : ""}</p>
  return (
    <article>
      <h1>{data.title}</h1>
      <p>{data.body}</p>
    </article>
  )
}
