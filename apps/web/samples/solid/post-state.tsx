import { useData, useHead, useState } from "@hamur/adapter-solid"

export default function Post() {
  const data = useData<{ title: string }>()
  const [likes, setLikes] = useState("likes", 0)
  useHead(() => ({ title: data().title }))
  return (
    <article>
      <h1>{data().title}</h1>
      <button type="button" onClick={() => setLikes(likes() + 1)}>
        {likes()} likes
      </button>
    </article>
  )
}
