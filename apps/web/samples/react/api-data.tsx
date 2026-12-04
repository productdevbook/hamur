import { useData } from "@hamur/adapter-react"

export default function Post() {
  const { title, body } = useData<{ title: string; body: string }>()
  return (
    <article>
      <h1>{title}</h1>
      <p>{body}</p>
    </article>
  )
}
