import { component$ } from "@qwik.dev/core"
import { read, useData } from "@hamur/adapter-qwik"
import { getPost } from "#server"
import PostCard from "../../components/PostCard.tsx"

export const meta = { layout: false }

export const reads = { post: read(getPost, { id: "second", view: "full" }) }

export default component$(() => {
  const data = useData(reads)
  return <PostCard post={data.value.post} />
})
