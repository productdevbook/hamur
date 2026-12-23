import { component$ } from "@qwik.dev/core"
import { param, read, useData, useHead, useState } from "@hamur/adapter-qwik"
import { getPost } from "#server"

export const reads = { post: read(getPost, { slug: param("slug") }) }

export default component$(() => {
  const data = useData(reads)
  const likes = useState("likes", () => 0)
  useHead(() => ({ title: data.value.post.title }))
  return (
    <article>
      <h1>{data.value.post.title}</h1>
      <button type="button" onClick$={() => likes.value++}>
        {likes.value} likes
      </button>
    </article>
  )
})
