import { useData, useHead, useState } from "@hamur/adapter-preact"

export default function Post() {
  const { title } = useData<{ title: string }>()
  const [likes, setLikes] = useState("likes", 0)
  useHead({ title })
  return (
    <article>
      <h1>{title}</h1>
      <button type="button" onClick={() => setLikes(likes + 1)}>
        {likes} likes
      </button>
    </article>
  )
}
